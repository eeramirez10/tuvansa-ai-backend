import OpenAI from "openai";
import type {
  SupplierQuoteAiExtractorPort,
  SupplierQuoteExtractedItem,
  SupplierQuoteExtraction,
} from "../../domain/contracts/supplier-quote-ai-extractor.port";
import { DocumentTextDto } from "../../domain/dtos/document-text.dto";

type JsonRecord = Record<string, unknown>;

const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value.trim().replace(/\s+/g, " ") : null;
const number = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(/[$,%\s,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};
const date = (value: unknown): string | null => {
  const candidate = text(value);
  if (!candidate) return null;
  const match = candidate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? candidate : null;
};
const confidence = (value: unknown): number => Math.min(1, Math.max(0, number(value) ?? 0));
const rounded = (value: number): number => Math.round((value + Number.EPSILON) * 10000) / 10000;
const close = (left: number, right: number): boolean => Math.abs(left - right) <= Math.max(0.05, Math.abs(right) * 0.005);

export class OpenAiSupplierQuoteExtractorService implements SupplierQuoteAiExtractorPort {
  private readonly client: OpenAI;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new OpenAI({ apiKey });
  }

  async extract(document: DocumentTextDto, fileName: string): Promise<SupplierQuoteExtraction> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: this.systemPrompt() },
        { role: "user", content: this.userPrompt(document) },
      ],
    });
    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error("El modelo no devolvió la cotización del proveedor.");
    return this.normalize(JSON.parse(raw), fileName);
  }

  private normalize(value: unknown, fileName: string): SupplierQuoteExtraction {
    const root = record(value);
    const supplierRaw = record(root.supplier);
    const headerRaw = record(root.header);
    const totalsRaw = record(root.totals);
    const warnings = Array.isArray(root.warnings) ? root.warnings.map(text).filter((item): item is string => Boolean(item)) : [];
    const currencyText = text(headerRaw.currency)?.toUpperCase();
    const currency = currencyText === "MXN" || currencyText === "USD" ? currencyText : null;
    const items = (Array.isArray(root.items) ? root.items : [])
      .map((item) => this.normalizeItem(item, warnings))
      .filter((item): item is SupplierQuoteExtractedItem => Boolean(item));

    const subtotal = number(totalsRaw.subtotal);
    const discount = number(totalsRaw.discount);
    const freight = number(totalsRaw.freight);
    const otherCharges = number(totalsRaw.otherCharges);
    const tax = number(totalsRaw.tax);
    const total = number(totalsRaw.total);
    const calculatedSubtotal = rounded(items.reduce((sum, item) => sum + (item.subtotal ?? 0), 0));
    if (subtotal !== null && calculatedSubtotal > 0 && !close(calculatedSubtotal, subtotal)) {
      warnings.push(`La suma de partidas (${calculatedSubtotal}) no coincide con el subtotal del documento (${subtotal}).`);
    }
    if (subtotal !== null && total !== null && tax !== null) {
      const calculatedTotal = rounded(subtotal - (discount ?? 0) + (freight ?? 0) + (otherCharges ?? 0) + tax);
      if (!close(calculatedTotal, total)) warnings.push("Los componentes comerciales no coinciden con el total impreso.");
    }
    if (!currency) warnings.push("No se identificó con certeza la moneda del documento.");
    if (items.length === 0) warnings.push("No se identificaron partidas de proveedor.");

    const extraction: SupplierQuoteExtraction = {
      fileName,
      supplier: {
        name: text(supplierRaw.name),
        taxId: text(supplierRaw.taxId),
        state: text(supplierRaw.state),
        contactName: text(supplierRaw.contactName),
        email: text(supplierRaw.email),
        phone: text(supplierRaw.phone),
        confidence: confidence(supplierRaw.confidence),
        evidence: text(supplierRaw.evidence),
      },
      header: {
        reference: text(headerRaw.reference),
        quoteDate: date(headerRaw.quoteDate),
        validUntil: date(headerRaw.validUntil),
        currency,
        exchangeRate: number(headerRaw.exchangeRate),
        paymentTerms: text(headerRaw.paymentTerms),
        deliveryTerms: text(headerRaw.deliveryTerms),
      },
      totals: {
        subtotal,
        discount,
        freight,
        otherCharges,
        taxIncluded: typeof totalsRaw.taxIncluded === "boolean" ? totalsRaw.taxIncluded : null,
        taxRate: number(totalsRaw.taxRate),
        tax,
        total,
      },
      items,
      warnings: [...new Set(warnings)],
      requiresReview: false,
    };
    extraction.requiresReview = extraction.warnings.length > 0 || items.some((item) => item.requiresReview);
    return extraction;
  }

  private normalizeItem(value: unknown, warnings: string[]): SupplierQuoteExtractedItem | null {
    const raw = record(value);
    const description = text(raw.description);
    if (!description) return null;
    const quantity = number(raw.quantity);
    const listUnitPrice = number(raw.listUnitPrice);
    const discountPct = number(raw.discountPct);
    let netUnitPrice = number(raw.netUnitPrice);
    if (netUnitPrice === null && listUnitPrice !== null && discountPct !== null) {
      netUnitPrice = rounded(listUnitPrice * (1 - discountPct / 100));
    }
    let subtotal = number(raw.subtotal);
    if (subtotal === null && quantity !== null && netUnitPrice !== null) subtotal = rounded(quantity * netUnitPrice);
    if (quantity !== null && netUnitPrice !== null && subtotal !== null && !close(rounded(quantity * netUnitPrice), subtotal)) {
      warnings.push(`La partida "${description.slice(0, 80)}" tiene un subtotal inconsistente.`);
    }
    const itemConfidence = confidence(raw.confidence);
    const requiresReview = Boolean(raw.requiresReview) || quantity === null || netUnitPrice === null || itemConfidence < 0.8;
    return {
      lineNumber: text(raw.lineNumber),
      supplierProductCode: text(raw.supplierProductCode),
      alternateCodes: Array.isArray(raw.alternateCodes) ? raw.alternateCodes.map(text).filter((item): item is string => Boolean(item)) : [],
      description,
      quantity,
      unit: text(raw.unit),
      listUnitPrice,
      discountPct,
      netUnitPrice,
      subtotal,
      brand: text(raw.brand),
      origin: text(raw.origin),
      deliveryTime: text(raw.deliveryTime),
      availableDate: date(raw.availableDate),
      minimumQuantity: number(raw.minimumQuantity),
      confidence: itemConfidence,
      requiresReview,
      evidence: text(raw.evidence),
    };
  }

  private userPrompt(document: DocumentTextDto): string {
    const hints = document.getExtractionHints();
    return `DOCUMENT_TEXT\n${document.getTextContent()}${hints ? `\n\nEXTRACTION_HINTS\n${hints}` : ""}`;
  }

  private systemPrompt(): string {
    return `Eres un extractor de cotizaciones de proveedores industriales. Devuelve exclusivamente JSON válido.
No inventes datos. Usa null cuando el documento no muestre un valor. Conserva la descripción comercial del proveedor.
En supplier extrae exclusivamente los datos de la empresa que emite la cotización, no los datos de TUVANSA como cliente. state es el estado/provincia de la dirección del proveedor y solo se devuelve cuando sea explícito.
Distingue precio de lista de precio neto. Aplica descuentos solo cuando estén explícitos. No conviertas monedas.
Ignora renglones vacíos y separa flete/cargos de las partidas de material. Las fechas deben ser YYYY-MM-DD.
taxRate y discountPct son porcentajes numéricos (16 significa 16%). confidence va de 0 a 1.
Marca requiresReview cuando falten cantidad o precio neto, la moneda sea ambigua o el renglón sea dudoso.
La evidencia debe ser un fragmento corto del renglón fuente, nunca una explicación extensa.
Esquema exacto:
{"supplier":{"name":null,"taxId":null,"state":null,"contactName":null,"email":null,"phone":null,"confidence":0,"evidence":null},"header":{"reference":null,"quoteDate":null,"validUntil":null,"currency":"MXN|USD|null","exchangeRate":null,"paymentTerms":null,"deliveryTerms":null},"totals":{"subtotal":null,"discount":null,"freight":null,"otherCharges":null,"taxIncluded":null,"taxRate":null,"tax":null,"total":null},"items":[{"lineNumber":null,"supplierProductCode":null,"alternateCodes":[],"description":"","quantity":null,"unit":null,"listUnitPrice":null,"discountPct":null,"netUnitPrice":null,"subtotal":null,"brand":null,"origin":null,"deliveryTime":null,"availableDate":null,"minimumQuantity":null,"confidence":0,"requiresReview":true,"evidence":null}],"warnings":[]}`;
  }
}

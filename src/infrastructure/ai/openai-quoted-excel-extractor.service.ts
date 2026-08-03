import OpenAI from "openai";
import { QuotedExcelAiExtractorPort } from "../../domain/contracts/quoted-excel-ai-extractor.port";
import { DocumentTextDto } from "../../domain/dtos/document-text.dto";
import { QuotedExcelExtractionResult } from "../../domain/entities/quoted-excel-extraction-result.entity";
import { QuotedExcelItem } from "../../domain/entities/quoted-excel-item.entity";
import { QuotedExcelAiRawItemDto } from "./dtos/quoted-excel-ai-raw-item.dto";
import { QuotedExcelAiRawResponseDto } from "./dtos/quoted-excel-ai-raw-response.dto";

export class OpenAiQuotedExcelExtractorService implements QuotedExcelAiExtractorPort {
  private readonly client: OpenAI;

  constructor(apiKey: string, private readonly model: string) {
    this.client = new OpenAI({ apiKey });
  }

  public async extract(documentText: DocumentTextDto): Promise<QuotedExcelExtractionResult> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: "system", content: this.systemPrompt() },
        {
          role: "user",
          content: `Extrae únicamente las partidas ya cotizadas de este Excel:\n\n${documentText.getTextContent()}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("El modelo no devolvió partidas del Excel.");

    const response = QuotedExcelAiRawResponseDto.fromUnknown(this.parseJson(content));
    const items = response
      .getItems()
      .map((item) => this.mapItem(item))
      .filter((item): item is QuotedExcelItem => item !== null);

    if (items.length === 0) {
      throw new Error("No se encontraron partidas cotizadas en el Excel.");
    }

    return new QuotedExcelExtractionResult(items);
  }

  private mapItem(raw: QuotedExcelAiRawItemDto): QuotedExcelItem | null {
    const descriptionOriginal = this.compact(raw.getDescriptionOriginal() ?? "");
    if (!descriptionOriginal) return null;

    const descriptionNormalized = this.compact(
      raw.getDescriptionNormalized() ?? descriptionOriginal,
    ).toUpperCase();
    const quantity = this.parseNumber(raw.getQuantity());
    const unitPrice = this.parseNumber(raw.getUnitPrice());
    const sourceSubtotal = this.parseNumber(raw.getSubtotal());
    const calculatedSubtotal = quantity !== null && unitPrice !== null
      ? this.round4(quantity * unitPrice)
      : null;
    const subtotal = sourceSubtotal ?? calculatedSubtotal;
    const subtotalMismatch =
      sourceSubtotal !== null &&
      calculatedSubtotal !== null &&
      Math.abs(sourceSubtotal - calculatedSubtotal) > Math.max(0.05, calculatedSubtotal * 0.001);
    const unit = this.compact(raw.getUnit() ?? "") || null;
    const currency = this.parseCurrency(raw.getCurrency());
    const deliveryTime = this.compact(raw.getDeliveryTime() ?? "") || null;
    const requiresReview =
      raw.getRequiresReview() ||
      quantity === null || quantity <= 0 ||
      !unit ||
      unitPrice === null || unitPrice <= 0 ||
      subtotal === null || subtotal <= 0 ||
      !currency ||
      !deliveryTime ||
      subtotalMismatch;

    return new QuotedExcelItem({
      descriptionOriginal,
      descriptionNormalized,
      quantity,
      unit,
      unitPrice,
      subtotal,
      currency,
      deliveryTime,
      requiresReview,
    });
  }

  private parseNumber(value: number | string | null): number | null {
    if (typeof value === "number") return Number.isFinite(value) ? this.round4(value) : null;
    if (typeof value !== "string") return null;

    const cleaned = value.replace(/[^0-9,.-]/g, "").trim();
    if (!cleaned) return null;
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    let normalized = cleaned;

    if (lastComma >= 0 && lastDot >= 0) {
      const decimalSeparator = lastComma > lastDot ? "," : ".";
      const thousandsSeparator = decimalSeparator === "," ? "." : ",";
      normalized = cleaned.split(thousandsSeparator).join("");
      if (decimalSeparator === ",") normalized = normalized.replace(",", ".");
    } else if (lastComma >= 0) {
      const decimalDigits = cleaned.length - lastComma - 1;
      normalized = decimalDigits > 0 && decimalDigits <= 2
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? this.round4(parsed) : null;
  }

  private parseCurrency(value: string | null): "MXN" | "USD" | null {
    if (!value) return null;
    const normalized = value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");

    if (normalized.includes("USD") || normalized.includes("DOLAR") || normalized.includes("DOLLAR")) {
      return "USD";
    }
    if (normalized.includes("MXN") || normalized.includes("PESO") || normalized === "MN") {
      return "MXN";
    }
    return null;
  }

  private parseJson(content: string): unknown {
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced?.[1]?.trim() ?? content.trim();
    try {
      return JSON.parse(candidate);
    } catch {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start >= 0 && end > start) return JSON.parse(candidate.slice(start, end + 1));
      throw new Error("La respuesta del modelo no contiene JSON válido.");
    }
  }

  private compact(value: string): string {
    return value.replace(/\s+/g, " ").trim();
  }

  private round4(value: number): number {
    return Number(value.toFixed(4));
  }

  private systemPrompt(): string {
    return `Eres un extractor de partidas de cotizaciones industriales ya terminadas en Excel.
Responde SOLO con JSON válido.

Extrae exclusivamente las filas de productos. Ignora por completo:
- número de partida
- encabezados y datos de Tuvansa
- datos del cliente
- folio, fecha, subtotal general, IVA y total general
- notas, firmas y condiciones comerciales

Para cada producto devuelve:
- description_original: descripción visible en el Excel
- description_normalizada: descripción limpia EN MAYÚSCULAS
- cantidad: número
- unidad: texto de la unidad
- precio_vendedor: precio unitario, sin símbolo de moneda
- subtotal: total de la fila, sin símbolo de moneda
- moneda: moneda específica de la partida. Normaliza dólares/dólares americanos a USD y pesos/MXN/M.N. a MXN
- tiempo_entrega: texto o null
- requiere_revision: true si falta descripción, cantidad, unidad, precio, subtotal, moneda o entrega, o si el total no parece corresponder

No inventes valores. Conserva el orden de las filas. No devuelvas filas de totales.

Salida exacta:
{
  "items": [
    {
      "description_original": "string",
      "description_normalizada": "string",
      "cantidad": 0,
      "unidad": "string|null",
      "precio_vendedor": 0,
      "subtotal": 0,
      "moneda": "MXN|USD|null",
      "tiempo_entrega": "string|null",
      "requiere_revision": false
    }
  ]
}`;
  }
}

import { QuoteCatalogCodeSuggestionInput } from "../contracts/quote-catalog-code-suggester.port";

const CATALOG_TYPES = new Set([
  "VALIDITY_DAYS",
  "PAYMENT_TERMS",
  "COMMERCIAL_CONDITIONS",
  "DELIVERY_TIME",
  "REVISION_REASON",
  "REJECTION_REASON",
  "CANCELLATION_REASON",
  "APPROVAL_RETURN_REASON",
  "PURCHASE_BRAND",
  "ORIGIN_RESTRICTION",
  "DELIVERY_STATE",
]);

export class SuggestQuoteCatalogCodeRequestDto {
  private constructor(private readonly input: QuoteCatalogCodeSuggestionInput) {}

  static create(value: unknown): SuggestQuoteCatalogCodeRequestDto {
    if (!value || typeof value !== "object") throw new Error("Body invalido.");
    const body = value as Record<string, unknown>;
    const type = typeof body.type === "string" ? body.type.trim().toUpperCase() : "";
    const label = typeof body.label === "string" ? body.label.trim() : "";
    if (!CATALOG_TYPES.has(type)) throw new Error("type es invalido.");
    if (!label || label.length > 260) throw new Error("label debe contener entre 1 y 260 caracteres.");

    const existingCodes = Array.isArray(body.existingCodes)
      ? [...new Set(body.existingCodes
          .filter((code): code is string => typeof code === "string")
          .map((code) => code.trim().toUpperCase())
          .filter(Boolean))].slice(0, 200)
      : [];

    return new SuggestQuoteCatalogCodeRequestDto({ type, label, existingCodes });
  }

  getInput(): QuoteCatalogCodeSuggestionInput {
    return { ...this.input, existingCodes: [...this.input.existingCodes] };
  }
}

import type { TechnicalDataSuggestionInput } from "../contracts/technical-data-suggester.port";

export class SuggestTechnicalDataRequestDto implements TechnicalDataSuggestionInput {
  private constructor(
    public readonly requestedDescription: string,
    public readonly supplierDescription: string | undefined,
    public readonly existingAttributes: Record<string, string>,
  ) {}

  static create(input: unknown): [string?, SuggestTechnicalDataRequestDto?] {
    if (!input || typeof input !== "object") return ["Invalid request body."];
    const body = input as Record<string, unknown>;
    const requestedDescription = typeof body.requestedDescription === "string" ? body.requestedDescription.trim() : "";
    const supplierDescription = typeof body.supplierDescription === "string" ? body.supplierDescription.trim() : undefined;
    if (!requestedDescription && !supplierDescription) return ["At least one product description is required."];
    const existingAttributes = body.existingAttributes && typeof body.existingAttributes === "object" && !Array.isArray(body.existingAttributes)
      ? Object.fromEntries(
          Object.entries(body.existingAttributes as Record<string, unknown>)
            .filter((entry): entry is [string, string] => typeof entry[1] === "string")
            .map(([key, value]) => [key.trim(), value.trim()])
            .filter(([key, value]) => Boolean(key && value)),
        )
      : {};
    return [, new SuggestTechnicalDataRequestDto(requestedDescription, supplierDescription || undefined, existingAttributes)];
  }
}

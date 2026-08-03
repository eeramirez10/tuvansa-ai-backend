import type { TechnicalDataBatchSuggestionInput } from "../contracts/technical-data-suggester.port";
import { SuggestTechnicalDataRequestDto } from "./suggest-technical-data-request.dto";

export class SuggestTechnicalDataBatchRequestDto {
  private constructor(public readonly items: TechnicalDataBatchSuggestionInput[]) {}

  static create(input: unknown): [string?, SuggestTechnicalDataBatchRequestDto?] {
    if (!input || typeof input !== "object") return ["Invalid request body."];
    const rawItems = (input as Record<string, unknown>).items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) return ["At least one item is required."];
    if (rawItems.length > 50) return ["A maximum of 50 items is allowed per request."];

    const items: TechnicalDataBatchSuggestionInput[] = [];
    const itemIds = new Set<string>();
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== "object") return ["Every item must be an object."];
      const body = rawItem as Record<string, unknown>;
      const itemId = typeof body.itemId === "string" ? body.itemId.trim() : "";
      if (!itemId) return ["Every item requires itemId."];
      if (itemIds.has(itemId)) return [`Duplicate itemId: ${itemId}.`];
      const [error, dto] = SuggestTechnicalDataRequestDto.create(body);
      if (error || !dto) return [`Item ${itemId}: ${error || "invalid technical data"}`];
      itemIds.add(itemId);
      items.push({
        itemId,
        requestedDescription: dto.requestedDescription.slice(0, 2000),
        supplierDescription: dto.supplierDescription?.slice(0, 2000),
        existingAttributes: dto.existingAttributes,
      });
    }
    return [, new SuggestTechnicalDataBatchRequestDto(items)];
  }
}

export interface QuoteCatalogCodeSuggestionInput {
  type: string;
  label: string;
  existingCodes: string[];
}

export abstract class QuoteCatalogCodeSuggesterPort {
  abstract suggest(input: QuoteCatalogCodeSuggestionInput): Promise<string>;
}

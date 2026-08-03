export interface TechnicalDataSuggestionInput {
  requestedDescription: string;
  supplierDescription?: string;
  existingAttributes: Record<string, string>;
}

export interface TechnicalAttributeSuggestion {
  key: string;
  label: string;
  value: string;
  confidence: number;
  evidence: string;
}

export interface TechnicalDataSuggestion {
  family: string;
  familyLabel: string;
  confidence: number;
  attributes: TechnicalAttributeSuggestion[];
}

export interface TechnicalDataBatchSuggestionInput extends TechnicalDataSuggestionInput {
  itemId: string;
}

export interface TechnicalDataBatchSuggestionItem extends TechnicalDataSuggestion {
  itemId: string;
}

export interface TechnicalDataBatchSuggestion {
  items: TechnicalDataBatchSuggestionItem[];
}

export abstract class TechnicalDataSuggesterPort {
  abstract suggest(input: TechnicalDataSuggestionInput): Promise<TechnicalDataSuggestion>;
  abstract suggestBatch(inputs: TechnicalDataBatchSuggestionInput[]): Promise<TechnicalDataBatchSuggestion>;
}

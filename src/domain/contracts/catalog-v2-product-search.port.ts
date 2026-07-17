export interface CatalogV2BranchAvailability {
  branchCode: string;
  branchName: string;
  stock: number;
  available: boolean;
}

export interface CatalogV2ProductCodeAvailability {
  icod: string;
  homeBranchCode: string | null;
  homeBranchName: string | null;
  description: string;
  unit: string;
  costs: {
    average: number;
    last: number;
    currency: "MXN" | "USD";
  };
  totalStock: number;
  availableInAnyBranch: boolean;
  branches: CatalogV2BranchAvailability[];
}

export interface CatalogV2ProductAvailability {
  totalStock: number;
  availableInAnyBranch: boolean;
  codes: CatalogV2ProductCodeAvailability[];
}

export interface CatalogV2SearchMatch {
  ean: string;
  productId: string;
  description: string;
  originalDescription: string;
  semanticSimilarity: number;
  semanticSimilarityPercent: number;
  finalSimilarity: number;
  finalSimilarityPercent: number;
  confidence: "high" | "medium" | "low";
  rankingStrategy: string;
  reasons: string[];
  availability: CatalogV2ProductAvailability | null;
}

export interface CatalogV2ProductSearchInput {
  query: string;
  branchCode: string;
  topK: number;
  candidateTopK: number;
  filters: Record<string, string>;
}

export interface CatalogV2ProductSearchResult {
  index: string;
  availabilityStatus: string;
  availabilityError: string | null;
  matches: CatalogV2SearchMatch[];
}

export interface CatalogV2ProductSearchPort {
  search(input: CatalogV2ProductSearchInput): Promise<CatalogV2ProductSearchResult>;
}

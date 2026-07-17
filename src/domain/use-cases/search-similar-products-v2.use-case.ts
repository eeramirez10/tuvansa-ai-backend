import {
  CatalogV2BranchAvailability,
  CatalogV2ProductCodeAvailability,
  CatalogV2ProductSearchPort,
  CatalogV2SearchMatch,
} from "../contracts/catalog-v2-product-search.port";
import { SearchSimilarProductsRequestDto } from "../dtos/search-similar-products-request.dto";

const BRANCH_NAMES: Record<string, string> = {
  "01": "MEXICO",
  "02": "MONTERREY",
  "03": "VERACRUZ",
  "04": "MEXICALI",
  "05": "QUERETARO",
  "06": "CANCUN",
  "07": "LOS CABOS",
};

type CatalogV2QuoteSource = "proscai-catalog-v2" | "proscai-catalog-v2-semantic";

interface QuoteSimilarProductV2Item {
  source: CatalogV2QuoteSource;
  ean: string;
  productId: string;
  description: string;
  originalDescription: string;
  semanticSimilarity: number;
  semanticSimilarityPercent: number;
  finalSimilarity: number;
  finalSimilarityPercent: number;
  similarity: number;
  similarityPercent: number;
  confidence: "high" | "medium" | "low";
  reasons: string[];
  rankingStrategy: string;
  branchCode: string;
  branchProductCode: string;
  availableInBranch: boolean;
  availableInAnyBranch: boolean;
  registeredInBranch: boolean;
  stockAvailableInBranch: boolean;
  stockAvailableInAnyBranch: boolean;
  resolvedBranchCode: string;
  codeTotalStock: number;
  eanTotalStock: number;
  branches: CatalogV2BranchAvailability[];
  branchProduct: {
    branchCode: string;
    branchName: string;
    id: string;
    code: string;
    ean: string;
    description: string;
    stock: number;
    unit: string;
    currency: "MXN" | "USD";
    averageCost: number;
    lastCost: number;
  } | null;
}

export class SearchSimilarProductsV2UseCase {
  constructor(
    private readonly catalogSearchPort: CatalogV2ProductSearchPort,
    private readonly source: CatalogV2QuoteSource = "proscai-catalog-v2",
  ) {}

  public async execute(request: SearchSimilarProductsRequestDto) {
    const result = await this.catalogSearchPort.search({
      query: request.query,
      branchCode: request.branchCode,
      topK: request.limit,
      candidateTopK: Math.max(request.topK, request.limit),
      filters: request.filters,
    });

    const items = result.matches.flatMap((match) => this.expandMatch(match, request.branchCode));

    return {
      source: this.source,
      index: result.index,
      query: request.query,
      branchCode: request.branchCode,
      availabilityStatus: result.availabilityStatus,
      availabilityError: result.availabilityError,
      semanticMatchesCount: result.matches.length,
      itemsCount: items.length,
      items,
    };
  }

  private expandMatch(
    match: CatalogV2SearchMatch,
    requestedBranchCode: string,
  ): QuoteSimilarProductV2Item[] {
    const codes = match.availability?.codes ?? [];
    if (codes.length === 0) {
      return [this.toUnresolvedItem(match, requestedBranchCode)];
    }

    return [...codes]
      .sort((left, right) => {
        const leftRequested = left.homeBranchCode === requestedBranchCode ? 1 : 0;
        const rightRequested = right.homeBranchCode === requestedBranchCode ? 1 : 0;
        return rightRequested - leftRequested || left.icod.localeCompare(right.icod);
      })
      .map((code) => this.toQuoteItem(match, code, requestedBranchCode));
  }

  private toQuoteItem(
    match: CatalogV2SearchMatch,
    code: CatalogV2ProductCodeAvailability,
    requestedBranchCode: string,
  ): QuoteSimilarProductV2Item {
    const resolvedBranchCode = code.homeBranchCode ?? "";
    const resolvedBranchName = code.homeBranchName
      ?? BRANCH_NAMES[resolvedBranchCode]
      ?? "SUCURSAL DESCONOCIDA";
    const homeBranchStock = code.branches.find((branch) => branch.branchCode === resolvedBranchCode)?.stock ?? 0;
    const registeredInBranch = resolvedBranchCode === requestedBranchCode;

    return {
      source: this.source,
      ean: match.ean,
      productId: match.productId,
      description: code.description || match.description,
      originalDescription: match.originalDescription,
      semanticSimilarity: match.semanticSimilarity,
      semanticSimilarityPercent: match.semanticSimilarityPercent,
      finalSimilarity: match.finalSimilarity,
      finalSimilarityPercent: match.finalSimilarityPercent,
      similarity: match.finalSimilarity,
      similarityPercent: match.finalSimilarityPercent,
      confidence: match.confidence,
      reasons: match.reasons,
      rankingStrategy: match.rankingStrategy,
      branchCode: requestedBranchCode,
      branchProductCode: code.icod,
      availableInBranch: registeredInBranch,
      availableInAnyBranch: Boolean(resolvedBranchCode),
      registeredInBranch,
      stockAvailableInBranch: registeredInBranch && homeBranchStock > 0,
      stockAvailableInAnyBranch: code.totalStock > 0,
      resolvedBranchCode,
      codeTotalStock: code.totalStock,
      eanTotalStock: match.availability?.totalStock ?? code.totalStock,
      branches: code.branches,
      branchProduct: {
        branchCode: resolvedBranchCode,
        branchName: resolvedBranchName,
        id: `${match.productId}:${code.icod}`,
        code: code.icod,
        ean: match.ean,
        description: code.description || match.originalDescription || match.description,
        stock: homeBranchStock,
        unit: code.unit,
        currency: code.costs.currency,
        averageCost: code.costs.average,
        lastCost: code.costs.last,
      },
    };
  }

  private toUnresolvedItem(
    match: CatalogV2SearchMatch,
    requestedBranchCode: string,
  ): QuoteSimilarProductV2Item {
    return {
      source: this.source,
      ean: match.ean,
      productId: match.productId,
      description: match.description,
      originalDescription: match.originalDescription,
      semanticSimilarity: match.semanticSimilarity,
      semanticSimilarityPercent: match.semanticSimilarityPercent,
      finalSimilarity: match.finalSimilarity,
      finalSimilarityPercent: match.finalSimilarityPercent,
      similarity: match.finalSimilarity,
      similarityPercent: match.finalSimilarityPercent,
      confidence: match.confidence,
      reasons: match.reasons,
      rankingStrategy: match.rankingStrategy,
      branchCode: requestedBranchCode,
      branchProductCode: "",
      availableInBranch: false,
      availableInAnyBranch: false,
      registeredInBranch: false,
      stockAvailableInBranch: false,
      stockAvailableInAnyBranch: false,
      resolvedBranchCode: "",
      codeTotalStock: 0,
      eanTotalStock: match.availability?.totalStock ?? 0,
      branches: [],
      branchProduct: null,
    };
  }
}

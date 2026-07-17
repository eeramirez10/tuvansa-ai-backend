import {
  CatalogV2BranchAvailability,
  CatalogV2ProductAvailability,
  CatalogV2ProductCodeAvailability,
  CatalogV2ProductSearchInput,
  CatalogV2ProductSearchPort,
  CatalogV2ProductSearchResult,
  CatalogV2SearchMatch,
} from "../../domain/contracts/catalog-v2-product-search.port";

export class CatalogV2ProductSearchService implements CatalogV2ProductSearchPort {
  constructor(
    private readonly searchUrl: string,
    private readonly timeoutMs: number,
  ) {}

  public async search(input: CatalogV2ProductSearchInput): Promise<CatalogV2ProductSearchResult> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.searchUrl, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        throw new Error(`Catalog v2 search returned HTTP ${response.status}.`);
      }

      const payload = await response.json() as unknown;
      return this.mapResponse(payload);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Catalog v2 search timed out.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private mapResponse(payload: unknown): CatalogV2ProductSearchResult {
    if (!payload || typeof payload !== "object") {
      throw new Error("Catalog v2 search returned an invalid response.");
    }

    const response = payload as Record<string, unknown>;
    if (!Array.isArray(response.items)) {
      throw new Error("Catalog v2 search response does not contain items.");
    }

    return {
      index: this.toText(response.index) || "proscai-catalog-v2",
      availabilityStatus: this.toText(response.availabilityStatus) || "unavailable",
      availabilityError: this.toNullableText(response.availabilityError),
      matches: response.items
        .map((item) => this.mapMatch(item))
        .filter((item): item is CatalogV2SearchMatch => item !== null),
    };
  }

  private mapMatch(input: unknown): CatalogV2SearchMatch | null {
    if (!input || typeof input !== "object") return null;

    const row = input as Record<string, unknown>;
    const ean = this.toText(row.ean);
    const productId = this.toText(row.productId);
    if (!ean || !productId) return null;

    return {
      ean,
      productId,
      description: this.toText(row.description),
      originalDescription: this.toText(row.originalDescription),
      semanticSimilarity: this.toNumber(row.semanticSimilarity),
      semanticSimilarityPercent: this.toNumber(row.semanticSimilarityPercent),
      finalSimilarity: this.toNumber(row.finalSimilarity),
      finalSimilarityPercent: this.toNumber(row.finalSimilarityPercent),
      confidence: this.toConfidence(row.confidence),
      rankingStrategy: this.toText(row.rankingStrategy),
      reasons: this.toTextArray(row.reasons),
      availability: this.mapAvailability(row.availability),
    };
  }

  private mapAvailability(input: unknown): CatalogV2ProductAvailability | null {
    if (!input || typeof input !== "object") return null;

    const row = input as Record<string, unknown>;
    return {
      totalStock: this.toNumber(row.totalStock),
      availableInAnyBranch: Boolean(row.availableInAnyBranch),
      codes: Array.isArray(row.codes)
        ? row.codes
            .map((code) => this.mapCode(code))
            .filter((code): code is CatalogV2ProductCodeAvailability => code !== null)
        : [],
    };
  }

  private mapCode(input: unknown): CatalogV2ProductCodeAvailability | null {
    if (!input || typeof input !== "object") return null;

    const row = input as Record<string, unknown>;
    const icod = this.toText(row.icod);
    if (!icod) return null;

    const costs = row.costs && typeof row.costs === "object"
      ? row.costs as Record<string, unknown>
      : {};

    return {
      icod,
      homeBranchCode: this.toNullableText(row.homeBranchCode),
      homeBranchName: this.toNullableText(row.homeBranchName),
      description: this.toText(row.description),
      unit: this.toText(row.unit),
      costs: {
        average: this.toNumber(costs.average),
        last: this.toNumber(costs.last),
        currency: this.toCurrency(costs.currency),
      },
      totalStock: this.toNumber(row.totalStock),
      availableInAnyBranch: Boolean(row.availableInAnyBranch),
      branches: Array.isArray(row.branches)
        ? row.branches
            .map((branch) => this.mapBranch(branch))
            .filter((branch): branch is CatalogV2BranchAvailability => branch !== null)
        : [],
    };
  }

  private mapBranch(input: unknown): CatalogV2BranchAvailability | null {
    if (!input || typeof input !== "object") return null;

    const row = input as Record<string, unknown>;
    const branchCode = this.toText(row.branchCode);
    if (!branchCode) return null;

    const stock = this.toNumber(row.stock);
    return {
      branchCode,
      branchName: this.toText(row.branchName),
      stock,
      available: stock > 0,
    };
  }

  private toText(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
  }

  private toNullableText(value: unknown): string | null {
    return this.toText(value) || null;
  }

  private toNumber(value: unknown): number {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  private toCurrency(value: unknown): "MXN" | "USD" {
    return String(value).toUpperCase() === "USD" ? "USD" : "MXN";
  }

  private toConfidence(value: unknown): "high" | "medium" | "low" {
    const confidence = this.toText(value).toLowerCase();
    if (confidence === "high" || confidence === "medium") return confidence;
    return "low";
  }

  private toTextArray(value: unknown): string[] {
    return Array.isArray(value) ? value.map((item) => this.toText(item)).filter(Boolean) : [];
  }
}

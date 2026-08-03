import "dotenv/config";
import cors from "cors";
import express from "express";
import { ExtractQuoteItemsUseCase } from "../domain/use-cases/extract-quote-items.use-case";
import { OpenAiQuoteAiExtractorService } from "../infrastructure/ai/openai-quote-ai-extractor.service";
import { OpenAiQuotedExcelExtractorService } from "../infrastructure/ai/openai-quoted-excel-extractor.service";
import { DocumentTypeDetector } from "../infrastructure/files/document-type-detector";
import { PdfDigitalReconciliationService } from "../infrastructure/files/pdf-digital-reconciliation.service";
import { PdfDigitalTextReader } from "../infrastructure/files/pdf-digital-text-reader";
import { PdfOcrTextReader } from "../infrastructure/files/pdf-ocr-text-reader";
import { QuoteDocumentTextExtractorService } from "../infrastructure/files/quote-document-text-extractor.service";
import { XlsxTextReader } from "../infrastructure/files/xlsx-text-reader";
import { LanguageDetectorService } from "../infrastructure/language/language-detector.service";
import { QuantityNormalizerService } from "../infrastructure/normalization/quantity-normalizer.service";
import { UnitNormalizerService } from "../infrastructure/normalization/unit-normalizer.service";
import { AppRoutes } from "./app-routes";
import { QuoteExtractionController } from "./quote-extraction/quote-extraction.controller";
import { QuoteExtractionRoutes } from "./quote-extraction/quote-extraction.routes";
import { CreateExtractionJobUseCase } from "../domain/use-cases/extraction-job/create-extraction-job.use-case";
import { GetExtractionJobResultUseCase } from "../domain/use-cases/extraction-job/get-extraction-job-result.use-case";
import { GetExtractionJobStatusUseCase } from "../domain/use-cases/extraction-job/get-extraction-job-status.use-case";
import { PostgresqlExtractionJobDatasource } from "../infrastructure/datasources/postgresql-extraction-job.datasource";
import { PostgresqlExtractionJobRepositoryimpl } from "../infrastructure/repositories/postgresql-extraction-job.repository-impl";
import { QuoteExtractionJobsController } from "./quote-extraction-job/controller";

import { ProcessExtractionJobUseCase } from "../domain/use-cases/extraction-job/process-extraction-job.use-case";
import { envs } from "../config/envs";
import { CreateTextExtractionJobUseCase } from "../domain/use-cases/extraction-job/create-text-extraction-job.use-case";
import { ExtractQuoteItemsFromTextUseCase } from "../domain/use-cases/extract-quote-items-from-text.use-case";
import { ExtractQuotedExcelItemsUseCase } from "../domain/use-cases/extract-quoted-excel-items.use-case";
import { QuoteExtractionJobsRoutes } from "./quote-extraction-job/routes.job";
import { OpenAiMissingProductsNormalizerService } from "../infrastructure/ai/openai-missing-products-normalizer.service";
import { NormalizeMissingProductsUseCase } from "../domain/use-cases/normalize-missing-products.use-case";
import { MissingProductsNormalizationController } from "./missing-products-normalization/controller";
import { MissingProductsNormalizationRoutes } from "./missing-products-normalization/routes";
import { SearchSimilarProductsUseCase } from "../domain/use-cases/search-similar-products.use-case";
import { VoyageTextEmbeddingService } from "../infrastructure/ai/voyage-text-embedding.service";
import { PineconeSemanticProductDatasource } from "../infrastructure/datasources/pinecone-semantic-product.datasource";
import { SemanticProductRepositoryImpl } from "../infrastructure/repositories/semantic-product.repository-impl";
import { ErpBranchProductLookupService } from "../infrastructure/http/erp-branch-product-lookup.service";
import { AiProductsController } from "./ai-products/controller";
import { AiProductsRoutes } from "./ai-products/routes";
import { CatalogV2ProductSearchService } from "../infrastructure/http/catalog-v2-product-search.service";
import { SearchSimilarProductsV2UseCase } from "../domain/use-cases/search-similar-products-v2.use-case";
import { OpenAiQuoteCatalogCodeSuggesterService } from "../infrastructure/ai/openai-quote-catalog-code-suggester.service";
import { SuggestQuoteCatalogCodeUseCase } from "../domain/use-cases/suggest-quote-catalog-code.use-case";
import { QuoteCatalogCodeController } from "./quote-catalog-code/controller";
import { QuoteCatalogCodeRoutes } from "./quote-catalog-code/routes";
import { OpenAiTechnicalDataSuggesterService } from "../infrastructure/ai/openai-technical-data-suggester.service";
import { SuggestTechnicalDataUseCase } from "../domain/use-cases/suggest-technical-data.use-case";
import { SuggestTechnicalDataBatchUseCase } from "../domain/use-cases/suggest-technical-data-batch.use-case";
import { TechnicalDataController } from "./technical-data/controller";
import { TechnicalDataRoutes } from "./technical-data/routes";
import { OpenAiSupplierQuoteExtractorService } from "../infrastructure/ai/openai-supplier-quote-extractor.service";
import { ExtractSupplierQuoteUseCase } from "../domain/use-cases/extract-supplier-quote.use-case";

export class Server {
  private readonly app = express();
  private readonly port: number;

  constructor(port: number) {
    this.port = port;
  }

  public configure(): void {
    this.app.use(cors());
    this.app.use(express.json({ limit: "2mb" }));

    const openAiApiKey = envs.openAiApiKey;
    const openAiModel = envs.openAiModel;
    const openAiOcrModel = envs.openAiOcrModel;
    const voyageApiKey = envs.voyageApiKey;
    const voyageModel = envs.voyageModel;
    const pineconeApiKey = envs.pineconeApiKey;
    const pineconeIndex = envs.pineconeIndex;
    const pineconeNamespace = envs.pineconeNamespace;
    const erpProductsBaseUrl = envs.erpProductsBaseUrl;
    const erpProductsTimeoutMs = envs.erpProductsTimeoutMs;
    const catalogV2SearchUrl = envs.catalogV2SearchUrl;
    const catalogV2SemanticSearchUrl = envs.catalogV2SemanticSearchUrl;
    const catalogV2SearchTimeoutMs = envs.catalogV2SearchTimeoutMs;

    const detector = new DocumentTypeDetector();
    const xlsxReader = new XlsxTextReader();
    const pdfReconciler = new PdfDigitalReconciliationService();
    const pdfReader = new PdfDigitalTextReader(pdfReconciler);
    const pdfOcrReader = envs.pdfOcrEnabled
      ? new PdfOcrTextReader(openAiApiKey, openAiOcrModel)
      : undefined;
    const documentExtractor = new QuoteDocumentTextExtractorService(
      detector,
      xlsxReader,
      pdfReader,
      pdfOcrReader,
    );

    const unitNormalizer = new UnitNormalizerService();
    const quantityNormalizer = new QuantityNormalizerService();
    const languageDetector = new LanguageDetectorService();

    const aiExtractor = new OpenAiQuoteAiExtractorService(
      openAiApiKey,
      openAiModel,
      unitNormalizer,
      quantityNormalizer,
      languageDetector,
    );
    const quotedExcelAiExtractor = new OpenAiQuotedExcelExtractorService(openAiApiKey, openAiModel);
    const supplierQuoteAiExtractor = new OpenAiSupplierQuoteExtractorService(openAiApiKey, openAiModel);
    const missingProductsNormalizer = new OpenAiMissingProductsNormalizerService(
      openAiApiKey,
      openAiModel,
      unitNormalizer,
      quantityNormalizer,
    );

    const useCase = new ExtractQuoteItemsUseCase(documentExtractor, aiExtractor);
    const extractQuotedExcelItemsUseCase = new ExtractQuotedExcelItemsUseCase(
      documentExtractor,
      quotedExcelAiExtractor,
    );
    const extractQuoteItemsFromTextUseCase = new ExtractQuoteItemsFromTextUseCase(aiExtractor);
    const extractSupplierQuoteUseCase = new ExtractSupplierQuoteUseCase(documentExtractor, supplierQuoteAiExtractor);
    const normalizeMissingProductsUseCase = new NormalizeMissingProductsUseCase(missingProductsNormalizer);


    const extractionJobDatasource = new PostgresqlExtractionJobDatasource();
    const extractionJobRepository = new PostgresqlExtractionJobRepositoryimpl(extractionJobDatasource);

    const createExtractionJobUseCase = new CreateExtractionJobUseCase(extractionJobRepository);
    const getExtractionJobStatusUseCase = new GetExtractionJobStatusUseCase(extractionJobRepository);
    const getExtractionJobResultUseCase = new GetExtractionJobResultUseCase(extractionJobRepository);

    const createTextExtractionJobUseCase = new CreateTextExtractionJobUseCase(extractionJobRepository)


    const processExtractionJobUseCase = new ProcessExtractionJobUseCase(
      extractionJobRepository,
      useCase,
      extractQuoteItemsFromTextUseCase,
      extractQuotedExcelItemsUseCase,
      extractSupplierQuoteUseCase,
    );


    const quoteExtractionJobsController = new QuoteExtractionJobsController(
      createExtractionJobUseCase,
      getExtractionJobStatusUseCase,
      getExtractionJobResultUseCase,
      processExtractionJobUseCase,
      createTextExtractionJobUseCase
    );




    const quoteExtractionJobsRoutes = new QuoteExtractionJobsRoutes(quoteExtractionJobsController);

    const missingProductsNormalizationController = new MissingProductsNormalizationController(
      normalizeMissingProductsUseCase,
    );
    const missingProductsNormalizationRoutes = new MissingProductsNormalizationRoutes(
      missingProductsNormalizationController,
    );

    const textEmbeddingService = new VoyageTextEmbeddingService(voyageApiKey, voyageModel);
    const semanticProductDatasource = new PineconeSemanticProductDatasource(
      pineconeApiKey,
      pineconeIndex,
    );
    const semanticProductRepository = new SemanticProductRepositoryImpl(semanticProductDatasource);
    const erpBranchProductLookupService = new ErpBranchProductLookupService(
      erpProductsBaseUrl,
      Number.isFinite(erpProductsTimeoutMs) && erpProductsTimeoutMs > 0 ? erpProductsTimeoutMs : 3500,
    );

    const searchSimilarProductsUseCase = new SearchSimilarProductsUseCase(
      textEmbeddingService,
      semanticProductRepository,
      erpBranchProductLookupService,
      pineconeNamespace,
    );
    const catalogV2SearchService = new CatalogV2ProductSearchService(
      catalogV2SearchUrl,
      Number.isFinite(catalogV2SearchTimeoutMs) && catalogV2SearchTimeoutMs > 0
        ? catalogV2SearchTimeoutMs
        : 40000,
    );
    const searchSimilarProductsV2UseCase = new SearchSimilarProductsV2UseCase(catalogV2SearchService);
    const catalogV2SemanticSearchService = new CatalogV2ProductSearchService(
      catalogV2SemanticSearchUrl,
      Number.isFinite(catalogV2SearchTimeoutMs) && catalogV2SearchTimeoutMs > 0
        ? catalogV2SearchTimeoutMs
        : 40000,
    );
    const searchSimilarProductsV2SemanticUseCase = new SearchSimilarProductsV2UseCase(
      catalogV2SemanticSearchService,
      "proscai-catalog-v2-semantic",
    );
    const aiProductsController = new AiProductsController(
      searchSimilarProductsUseCase,
      searchSimilarProductsV2UseCase,
      searchSimilarProductsV2SemanticUseCase,
    );
    const aiProductsRoutes = new AiProductsRoutes(aiProductsController);
    const quoteCatalogCodeSuggester = new OpenAiQuoteCatalogCodeSuggesterService(
      openAiApiKey,
      openAiModel,
    );
    const suggestQuoteCatalogCodeUseCase = new SuggestQuoteCatalogCodeUseCase(
      quoteCatalogCodeSuggester,
    );
    const quoteCatalogCodeController = new QuoteCatalogCodeController(
      suggestQuoteCatalogCodeUseCase,
    );
    const quoteCatalogCodeRoutes = new QuoteCatalogCodeRoutes(quoteCatalogCodeController);
    const technicalDataSuggester = new OpenAiTechnicalDataSuggesterService(openAiApiKey, openAiModel);
    const technicalDataUseCase = new SuggestTechnicalDataUseCase(technicalDataSuggester);
    const technicalDataBatchUseCase = new SuggestTechnicalDataBatchUseCase(technicalDataSuggester);
    const technicalDataController = new TechnicalDataController(technicalDataUseCase, technicalDataBatchUseCase);
    const technicalDataRoutes = new TechnicalDataRoutes(technicalDataController);

    const controller = new QuoteExtractionController(useCase);
    const quoteExtractionRoutes = new QuoteExtractionRoutes(controller);
    const appRoutes = new AppRoutes(
      quoteExtractionRoutes,
      quoteExtractionJobsRoutes,
      missingProductsNormalizationRoutes,
      aiProductsRoutes,
      quoteCatalogCodeRoutes,
      technicalDataRoutes,
    );





    appRoutes.register(this.app);
  }

  public start(): void {
    this.app.listen(this.port, () => {
      // eslint-disable-next-line no-console
      console.log(`Backend escuchando en http://localhost:${this.port}`);
    });
  }
}

const port = Number(envs.port);
const server = new Server(port);
server.configure();
server.start();

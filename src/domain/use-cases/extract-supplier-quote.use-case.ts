import { DocumentTextExtractorPort } from "../contracts/document-text-extractor.port";
import { SupplierQuoteAiExtractorPort } from "../contracts/supplier-quote-ai-extractor.port";
import { UploadQuoteFileDto } from "../dtos/upload-quote-file.dto";

export class ExtractSupplierQuoteUseCase {
  constructor(
    private readonly documentTextExtractor: DocumentTextExtractorPort,
    private readonly supplierQuoteExtractor: SupplierQuoteAiExtractorPort,
  ) {}

  async execute(file: UploadQuoteFileDto) {
    const document = await this.documentTextExtractor.extract(file);
    return this.supplierQuoteExtractor.extract(document, file.getOriginalName());
  }
}

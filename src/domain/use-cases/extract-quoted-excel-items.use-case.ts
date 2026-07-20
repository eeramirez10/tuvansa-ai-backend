import { DocumentTextExtractorPort } from "../contracts/document-text-extractor.port";
import { QuotedExcelAiExtractorPort } from "../contracts/quoted-excel-ai-extractor.port";
import { ExtractQuotedExcelResponseDto } from "../dtos/extract-quoted-excel-response.dto";
import { UploadQuoteFileDto } from "../dtos/upload-quote-file.dto";
import { SupportedFileType } from "../value-objects/supported-file-type";

export class ExtractQuotedExcelItemsUseCase {
  constructor(
    private readonly documentTextExtractor: DocumentTextExtractorPort,
    private readonly quotedExcelExtractor: QuotedExcelAiExtractorPort,
  ) {}

  public async execute(file: UploadQuoteFileDto): Promise<ExtractQuotedExcelResponseDto> {
    const documentText = await this.documentTextExtractor.extract(file);
    if (documentText.getFileType() !== SupportedFileType.XLSX) {
      throw new Error("La importación de cotización terminada solo acepta archivos XLSX o XLS.");
    }

    const result = await this.quotedExcelExtractor.extract(documentText);
    return new ExtractQuotedExcelResponseDto({
      fileName: file.getOriginalName(),
      items: result.getItems(),
    });
  }
}

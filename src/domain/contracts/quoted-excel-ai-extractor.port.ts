import { DocumentTextDto } from "../dtos/document-text.dto";
import { QuotedExcelExtractionResult } from "../entities/quoted-excel-extraction-result.entity";

export abstract class QuotedExcelAiExtractorPort {
  abstract extract(documentText: DocumentTextDto): Promise<QuotedExcelExtractionResult>;
}

import { DocumentTextExtractorPort } from "../../domain/contracts/document-text-extractor.port";
import { DocumentTextDto } from "../../domain/dtos/document-text.dto";
import { UploadQuoteFileDto } from "../../domain/dtos/upload-quote-file.dto";
import { SupportedFileType } from "../../domain/value-objects/supported-file-type";
import { DocumentTypeDetector } from "./document-type-detector";
import { PdfDigitalTextReader } from "./pdf-digital-text-reader";
import { PdfOcrTextReader } from "./pdf-ocr-text-reader";
import { XlsxTextReader } from "./xlsx-text-reader";

export class QuoteDocumentTextExtractorService implements DocumentTextExtractorPort {
  private readonly detector: DocumentTypeDetector;
  private readonly xlsxReader: XlsxTextReader;
  private readonly pdfReader: PdfDigitalTextReader;
  private readonly pdfOcrReader?: PdfOcrTextReader;

  constructor(
    detector: DocumentTypeDetector,
    xlsxReader: XlsxTextReader,
    pdfReader: PdfDigitalTextReader,
    pdfOcrReader?: PdfOcrTextReader,
  ) {
    this.detector = detector;
    this.xlsxReader = xlsxReader;
    this.pdfReader = pdfReader;
    this.pdfOcrReader = pdfOcrReader;
  }

  public async extract(file: UploadQuoteFileDto): Promise<DocumentTextDto> {
    const fileType = this.detector.detect(file.getOriginalName(), file.getMimeType());

    let textContent = "";
    let extractionHints: string | null = null;
    if (fileType === SupportedFileType.XLSX) {
      textContent = this.xlsxReader.read(file.getBuffer());
    }

    if (fileType === SupportedFileType.PDF_DIGITAL) {
      const pdfReadResult = await this.pdfReader.read(file.getBuffer());
      textContent = pdfReadResult.textContent;
      extractionHints = pdfReadResult.extractionHints;

      if (this.isMissingSearchableText(textContent)) {
        if (!this.pdfOcrReader) {
          throw new Error(
            "Este PDF no contiene texto legible. Aplica OCR con Acrobat Pro y vuelve a subirlo.",
          );
        }

        try {
          const ocrText = await this.pdfOcrReader.read(file.getBuffer());
          if (this.isMissingSearchableText(ocrText)) {
            throw new Error("OCR no devolvio texto legible.");
          }
          textContent = ocrText;
          extractionHints = null;
        } catch {
          throw new Error(
            "No se pudo extraer texto del PDF mediante OCR. Verifica que el archivo sea legible.",
          );
        }
      }
    }

    if (textContent.trim().length < 8) {
      throw new Error(
        "No se pudo extraer texto util del archivo. Verifica que el documento tenga contenido legible.",
      );
    }

    return new DocumentTextDto({
      textContent,
      fileType,
      extractionHints,
    });
  }

  private isMissingSearchableText(textContent: string): boolean {
    const compact = textContent.replace(/\s+/g, " ").trim();
    if (compact.length < 24) return true;
    const readableCharacters = compact.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
    const readableRatio = readableCharacters / compact.length;
    return readableRatio < 0.35 || compact.split(" ").filter(Boolean).length < 5;
  }
}

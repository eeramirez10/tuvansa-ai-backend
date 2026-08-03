import { promises as fs } from "node:fs";
import path from "node:path";
import { UploadQuoteFileDto } from "../../dtos/upload-quote-file.dto";
import { ExtractionJobRepository } from "../../repositories/extraction-job.repository";
import { ExtractQuoteItemsUseCase } from "../extract-quote-items.use-case";
import { ExtractionJobInputType, ExtractionJobPurpose } from "../../entities/extraction-job.entity";
import { ExtractQuoteItemsFromTextUseCase } from "../extract-quote-items-from-text.use-case";
import { ExtractQuotedExcelItemsUseCase } from "../extract-quoted-excel-items.use-case";
import { ExtractSupplierQuoteUseCase } from "../extract-supplier-quote.use-case";


export class ProcessExtractionJobUseCase {
  constructor(
    private readonly extractionJobRepository: ExtractionJobRepository,
    private readonly extractQuoteItemsUseCase: ExtractQuoteItemsUseCase,
    private readonly extractQuoteItemsFromTextUseCase: ExtractQuoteItemsFromTextUseCase,
    private readonly extractQuotedExcelItemsUseCase: ExtractQuotedExcelItemsUseCase,
    private readonly extractSupplierQuoteUseCase: ExtractSupplierQuoteUseCase,
  ) { }

  public async execute(jobId: string): Promise<void> {
    const job = await this.extractionJobRepository.findById(jobId);
    if (!job) return;
    let claimed = false;

    try {
      claimed = await this.extractionJobRepository.markProcessing(jobId, 10);
      if (!claimed) return;

      if (job.inputType === ExtractionJobInputType.TEXT) {
        if (!job.inputText?.trim()) {
          throw new Error("El job de texto no contiene contenido para procesar.");
        }

        await this.extractionJobRepository.updateProgress(jobId, 40);
        const resultDto = await this.extractQuoteItemsFromTextUseCase.execute(job.inputText, job.source);
        await this.extractionJobRepository.updateProgress(jobId, 90);
        await this.extractionJobRepository.markCompleted(jobId, resultDto.toJSON());
        return;
      }

      const buffer = await fs.readFile(job.filePath);
      await this.extractionJobRepository.updateProgress(jobId, 40);

      const fileDto = UploadQuoteFileDto.create({
        buffer,
        originalname: job.fileName,
        mimetype: this.detectMimeType(job.fileName),
      });

      const resultDto = job.purpose === ExtractionJobPurpose.QUOTED_EXCEL
        ? await this.extractQuotedExcelItemsUseCase.execute(fileDto)
        : job.purpose === ExtractionJobPurpose.SUPPLIER_QUOTE
          ? await this.extractSupplierQuoteUseCase.execute(fileDto)
          : await this.extractQuoteItemsUseCase.execute(fileDto);
      await this.extractionJobRepository.updateProgress(jobId, 90);
      await this.extractionJobRepository.markCompleted(
        jobId,
        "toJSON" in resultDto && typeof resultDto.toJSON === "function" ? resultDto.toJSON() : resultDto,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error no controlado.";
      await this.extractionJobRepository.markFailed(jobId, message);
    } finally {
      if (claimed && job.inputType === ExtractionJobInputType.FILE && job.filePath) {
        await fs.unlink(job.filePath).catch(() => undefined);
      }
    }

  }

  private detectMimeType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    if (ext === ".pdf") return "application/pdf";
    if (ext === ".xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (ext === ".xls") return "application/vnd.ms-excel";
    return "application/octet-stream";
  }
}

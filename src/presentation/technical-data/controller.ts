import type { Request, Response } from "express";
import { SuggestTechnicalDataRequestDto } from "../../domain/dtos/suggest-technical-data-request.dto";
import { SuggestTechnicalDataBatchRequestDto } from "../../domain/dtos/suggest-technical-data-batch-request.dto";
import { SuggestTechnicalDataUseCase } from "../../domain/use-cases/suggest-technical-data.use-case";
import { SuggestTechnicalDataBatchUseCase } from "../../domain/use-cases/suggest-technical-data-batch.use-case";

export class TechnicalDataController {
  constructor(
    private readonly useCase: SuggestTechnicalDataUseCase,
    private readonly batchUseCase: SuggestTechnicalDataBatchUseCase,
  ) {}

  suggest = async (req: Request, res: Response): Promise<void> => {
    const [error, dto] = SuggestTechnicalDataRequestDto.create(req.body);
    if (error || !dto) {
      res.status(400).json({ error });
      return;
    }
    try {
      res.status(200).json(await this.useCase.execute(dto));
    } catch (cause) {
      res.status(502).json({ error: cause instanceof Error ? cause.message : "No se pudieron sugerir datos técnicos." });
    }
  };

  suggestBatch = async (req: Request, res: Response): Promise<void> => {
    const [error, dto] = SuggestTechnicalDataBatchRequestDto.create(req.body);
    if (error || !dto) {
      res.status(400).json({ error });
      return;
    }
    try {
      res.status(200).json(await this.batchUseCase.execute(dto));
    } catch (cause) {
      res.status(502).json({ error: cause instanceof Error ? cause.message : "No se pudieron sugerir datos técnicos por lote." });
    }
  };
}

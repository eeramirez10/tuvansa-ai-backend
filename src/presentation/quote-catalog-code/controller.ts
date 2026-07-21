import { Request, Response } from "express";
import { SuggestQuoteCatalogCodeRequestDto } from "../../domain/dtos/suggest-quote-catalog-code-request.dto";
import { SuggestQuoteCatalogCodeUseCase } from "../../domain/use-cases/suggest-quote-catalog-code.use-case";

export class QuoteCatalogCodeController {
  constructor(private readonly useCase: SuggestQuoteCatalogCodeUseCase) {}

  suggest = async (req: Request, res: Response): Promise<Response> => {
    try {
      const dto = SuggestQuoteCatalogCodeRequestDto.create(req.body);
      const result = await this.useCase.execute(dto);
      return res.status(200).json(result.toJSON());
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo generar el codigo interno.";
      return res.status(400).json({ error: message });
    }
  };
}

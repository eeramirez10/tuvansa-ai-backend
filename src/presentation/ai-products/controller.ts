import { Request, Response } from "express";
import { SearchSimilarProductsRequestDto } from "../../domain/dtos/search-similar-products-request.dto";
import { SearchSimilarProductsUseCase } from "../../domain/use-cases/search-similar-products.use-case";
import { SearchSimilarProductsV2UseCase } from "../../domain/use-cases/search-similar-products-v2.use-case";

export class AiProductsController {
  constructor(
    private readonly searchSimilarProductsUseCase: SearchSimilarProductsUseCase,
    private readonly searchSimilarProductsV2UseCase: SearchSimilarProductsV2UseCase,
    private readonly searchSimilarProductsV2SemanticUseCase: SearchSimilarProductsV2UseCase,
  ) {}

  public searchSimilar = async (req: Request, res: Response): Promise<Response> => {
    try {
      const requestDto = SearchSimilarProductsRequestDto.create(req.body);
      const responseDto = await this.searchSimilarProductsUseCase.execute(requestDto);
      return res.status(200).json(responseDto.toJSON());
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error no controlado.";
      return res.status(400).json({ error: message });
    }
  };

  public searchSimilarV2 = async (req: Request, res: Response): Promise<Response> => {
    return this.searchV2(req, res, this.searchSimilarProductsV2UseCase);
  };

  public searchSimilarV2Semantic = async (req: Request, res: Response): Promise<Response> => {
    return this.searchV2(req, res, this.searchSimilarProductsV2SemanticUseCase);
  };

  private searchV2 = async (
    req: Request,
    res: Response,
    useCase: SearchSimilarProductsV2UseCase,
  ): Promise<Response> => {
    let requestDto: SearchSimilarProductsRequestDto;
    try {
      requestDto = SearchSimilarProductsRequestDto.create(req.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Solicitud invalida.";
      return res.status(400).json({ error: message });
    }

    try {
      const response = await useCase.execute(requestDto);
      return res.status(200).json(response);
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo consultar proscai-catalog-v2.";
      return res.status(502).json({ error: message });
    }
  };
}

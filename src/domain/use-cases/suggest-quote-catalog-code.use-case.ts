import { QuoteCatalogCodeSuggesterPort } from "../contracts/quote-catalog-code-suggester.port";
import { SuggestQuoteCatalogCodeRequestDto } from "../dtos/suggest-quote-catalog-code-request.dto";
import { SuggestQuoteCatalogCodeResponseDto } from "../dtos/suggest-quote-catalog-code-response.dto";

export class SuggestQuoteCatalogCodeUseCase {
  constructor(private readonly suggester: QuoteCatalogCodeSuggesterPort) {}

  async execute(dto: SuggestQuoteCatalogCodeRequestDto): Promise<SuggestQuoteCatalogCodeResponseDto> {
    const code = await this.suggester.suggest(dto.getInput());
    return new SuggestQuoteCatalogCodeResponseDto(code);
  }
}

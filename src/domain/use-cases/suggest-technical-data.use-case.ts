import { TechnicalDataSuggesterPort } from "../contracts/technical-data-suggester.port";
import { SuggestTechnicalDataRequestDto } from "../dtos/suggest-technical-data-request.dto";

export class SuggestTechnicalDataUseCase {
  constructor(private readonly suggester: TechnicalDataSuggesterPort) {}

  execute(dto: SuggestTechnicalDataRequestDto) {
    return this.suggester.suggest(dto);
  }
}

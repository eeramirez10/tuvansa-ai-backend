import { TechnicalDataSuggesterPort } from "../contracts/technical-data-suggester.port";
import { SuggestTechnicalDataBatchRequestDto } from "../dtos/suggest-technical-data-batch-request.dto";

export class SuggestTechnicalDataBatchUseCase {
  constructor(private readonly suggester: TechnicalDataSuggesterPort) {}

  execute(dto: SuggestTechnicalDataBatchRequestDto) {
    return this.suggester.suggestBatch(dto.items);
  }
}

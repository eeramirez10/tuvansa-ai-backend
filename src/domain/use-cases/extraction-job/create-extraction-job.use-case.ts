import { ExtractionJobMapper } from '../../../infrastructure/mappers/extraction-job/extraction-job.mapper';
import { ExtractionJobRepository } from '../../repositories/extraction-job.repository';
import { ExtractionJobPurpose } from '../../entities/extraction-job.entity';


export class CreateExtractionJobUseCase {

  constructor(private readonly repository: ExtractionJobRepository) { }


  public async execute(
    fileName: string,
    filePath: string,
    purpose = ExtractionJobPurpose.QUOTE_REQUEST,
  ) {

    const job = await this.repository.createQueued(fileName, filePath, purpose)

    return ExtractionJobMapper.toEntity({ ...job })
  }
}

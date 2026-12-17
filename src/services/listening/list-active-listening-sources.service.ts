import type { ListeningSourceSafeDto } from '@repositories/mocks/listening-sources.repository';
import { DEFAULT_EXAM_CODE } from '@lib/exams/exam-registry';

export interface ListActiveListeningSourcesRepositoryPort {
  listActiveSources(examCode?: string): Promise<ListeningSourceSafeDto[]>;
}

export interface ListActiveListeningSourcesServiceDeps {
  repository: ListActiveListeningSourcesRepositoryPort;
}

/** The user-facing catalog (GET /listening/sources) — see ListeningSourcesRepository.listActiveSources for why this is pre-filtered to ACTIVE. */
export class ListActiveListeningSourcesService {
  constructor(private readonly deps: ListActiveListeningSourcesServiceDeps) {}

  async execute(examCode: string = DEFAULT_EXAM_CODE): Promise<ListeningSourceSafeDto[]> {
    return this.deps.repository.listActiveSources(examCode);
  }
}

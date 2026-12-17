import type { ListeningTestGroupDto } from '@lib/listening/listening-test-grouping';
import { DEFAULT_EXAM_CODE } from '@lib/exams/exam-registry';
import { groupListeningSourcesIntoTests } from '@lib/listening/listening-test-grouping';
import type { ListeningSourceSafeDto } from '@repositories/mocks/listening-sources.repository';

export interface ListActiveListeningTestsRepositoryPort {
  listActiveSources(examCode?: string): Promise<ListeningSourceSafeDto[]>;
}

export interface ListActiveListeningTestsServiceDeps {
  repository: ListActiveListeningTestsRepositoryPort;
}

/** User-facing catalog grouped by YouTube video (one card = one full test). */
export class ListActiveListeningTestsService {
  constructor(private readonly deps: ListActiveListeningTestsServiceDeps) {}

  async execute(examCode: string = DEFAULT_EXAM_CODE): Promise<ListeningTestGroupDto[]> {
    const sources = await this.deps.repository.listActiveSources(examCode);
    return groupListeningSourcesIntoTests(sources);
  }
}

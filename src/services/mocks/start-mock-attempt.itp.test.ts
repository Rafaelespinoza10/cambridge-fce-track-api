import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { DataSource } from 'typeorm';

import { StartMockAttemptService, StartMockAttemptError } from './start-mock-attempt.service';
import type { MockAttemptsRepositoryPort } from './start-mock-attempt.service';
import { ExamType, MockAttemptStatus } from '@models/enums';
import type { MockAttempt } from '@models/MockAttempt';
import { TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG } from '@lib/mocks/mock-attempt-catalog';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const STARTED_AT = new Date('2026-01-01T09:00:00Z');
const FAKE_DATA_SOURCE = {
  transaction: async <T>(work: (manager: never) => Promise<T>) => work({} as never),
} as unknown as DataSource;

function attempt(examType: ExamType): MockAttempt {
  return {
    id: 'attempt-1',
    user_id: USER_ID,
    exam_type: examType,
    status: MockAttemptStatus.IN_PROGRESS,
    started_at: STARTED_AT,
    submitted_at: null,
    result_mock_test_id: null,
    created_at: STARTED_AT,
    updated_at: STARTED_AT,
  } as MockAttempt;
}

function makeService(active: MockAttempt | null) {
  const created: {
    examType?: unknown;
    sections?: { sectionCode: string; timeLimitSeconds: number }[];
  } = {};
  const repo: MockAttemptsRepositoryPort = {
    findActiveByUser: async () => active,
    createAttemptWithSections: async (data) => {
      created.examType = data.examType;
      created.sections = data.sections as typeof created.sections;
      return attempt(data.examType);
    },
    findSectionsByAttempt: async () => [],
  };
  return {
    service: new StartMockAttemptService(FAKE_DATA_SOURCE, { mockAttempts: () => repo }),
    created,
  };
}

describe('StartMockAttemptService — TOEFL ITP', () => {
  it('creates a full ITP attempt with every ITP section and its timer', async () => {
    const { service, created } = makeService(null);
    await service.execute(USER_ID, ExamType.TOEFL_ITP, STARTED_AT);
    assert.equal(created.examType, ExamType.TOEFL_ITP);
    assert.deepEqual(
      created.sections?.map((s) => s.sectionCode),
      TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.map((e) => e.sectionCode),
    );
    assert.equal(
      created.sections?.find((s) => s.sectionCode === 'itp-structure')?.timeLimitSeconds,
      540,
    );
  });

  it('supports the ITP "structure" scope and rejects B2-only scopes', async () => {
    const { service, created } = makeService(null);
    await service.execute(USER_ID, ExamType.TOEFL_ITP, STARTED_AT, 'structure');
    assert.deepEqual(
      created.sections?.map((s) => s.sectionCode),
      ['itp-structure', 'itp-written-expression-1', 'itp-written-expression-2'],
    );
    await assert.rejects(
      () => makeService(null).service.execute(USER_ID, ExamType.TOEFL_ITP, STARTED_AT, 'writing'),
      StartMockAttemptError,
    );
    await assert.rejects(
      () => makeService(null).service.execute(USER_ID, ExamType.B2_FIRST, STARTED_AT, 'structure'),
      StartMockAttemptError,
    );
  });

  it('refuses to resume an active attempt of a different exam, still resumes the same exam', async () => {
    await assert.rejects(
      () =>
        makeService(attempt(ExamType.B2_FIRST)).service.execute(
          USER_ID,
          ExamType.TOEFL_ITP,
          STARTED_AT,
        ),
      /B2_FIRST mock attempt is already in progress/,
    );
    const resumed = await makeService(attempt(ExamType.TOEFL_ITP)).service.execute(
      USER_ID,
      ExamType.TOEFL_ITP,
      STARTED_AT,
    );
    assert.equal(resumed.resumed, true);
  });

  it('still rejects exams without a timed-mock catalog', async () => {
    await assert.rejects(
      () => makeService(null).service.execute(USER_ID, ExamType.IELTS, STARTED_AT),
      StartMockAttemptError,
    );
  });
});

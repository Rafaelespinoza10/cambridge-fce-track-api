import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { DataSource } from 'typeorm';

import { SubmitMockAttemptService } from './submit-mock-attempt.service';
import type {
  MockAttemptsRepositoryPort,
  MocksRepositoryPort,
} from './submit-mock-attempt.service';
import {
  ExamType,
  MockAttemptStatus,
  MockAttemptSectionStatus,
  MockAttemptSectionContentType,
  MockType,
} from '@models/enums';
import type { MockAttempt } from '@models/MockAttempt';
import type { MockAttemptSection } from '@models/MockAttemptSection';
import { estimateToeflItpResult } from '@lib/mocks/estimate-toefl-itp-result';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const AT = new Date('2026-01-01T12:00:00Z');

function section(code: string, raw: number, max: number): MockAttemptSection {
  return {
    id: `s-${code}`,
    mock_attempt_id: 'attempt-1',
    section_code: code,
    content_type: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    status: MockAttemptSectionStatus.COMPLETED,
    time_limit_seconds: 600,
    started_at: AT,
    completed_at: AT,
    raw_score: String(raw),
    max_score: String(max),
  } as MockAttemptSection;
}

function run(sections: MockAttemptSection[]) {
  const createMock: Record<string, unknown>[] = [];
  const createSections: { sectionCode: string; rawScore: number; maxScore: number }[][] = [];
  const mockAttempts: MockAttemptsRepositoryPort = {
    findByIdForUser: async () =>
      ({
        id: 'attempt-1',
        user_id: USER_ID,
        exam_type: ExamType.TOEFL_ITP,
        status: MockAttemptStatus.IN_PROGRESS,
        started_at: AT,
        submitted_at: null,
        result_mock_test_id: null,
      }) as MockAttempt,
    findSectionsByAttempt: async () => sections,
    completeAttempt: async () => undefined,
  };
  const mocks: MocksRepositoryPort = {
    createMock: async (data) => {
      createMock.push(data as unknown as Record<string, unknown>);
      return { id: 'mock-test-1' } as never;
    },
    createSections: async (data) => {
      createSections.push(data as never);
      return [] as never;
    },
    resolveExamSectionIds: async () => new Map(),
  };
  const service = new SubmitMockAttemptService({} as DataSource, {
    mockAttempts: () => mockAttempts,
    mocks: () => mocks,
  });
  return { service, createMock, createSections };
}

describe('SubmitMockAttemptService — TOEFL ITP', () => {
  const fullSections = [
    section('itp-listening-part-a', 2, 3),
    section('itp-listening-part-b', 3, 4),
    section('itp-listening-part-c', 2, 3),
    section('itp-structure', 12, 15),
    section('itp-written-expression-1', 10, 13),
    section('itp-written-expression-2', 9, 12),
    ...[1, 2, 3, 4, 5].map((n) => section(`itp-reading-passage-${n}`, 7, 10)),
  ];

  it('files a complete ITP sitting as FULL with an ETS-scale estimate over its 3 groups', async () => {
    const { service, createMock } = run(fullSections);
    await service.execute(USER_ID, 'attempt-1', AT);
    const mock = createMock[0]!;
    assert.equal(mock.mockType, MockType.FULL);
    assert.equal(mock.scoreScale, 'TOEFL_ITP_310_TO_677');
    // listening 7/10 = 70, structure 31/40 = 77.5, reading 35/50 = 70 -> 72.5
    assert.deepEqual(
      { score: mock.estimatedStandardizedScore, level: mock.estimatedLevel },
      {
        score: estimateToeflItpResult(72.5).estimatedScore,
        level: estimateToeflItpResult(72.5).estimatedLevel,
      },
    );
    assert.match(String(mock.notes), /not an official ETS result/);
    assert.doesNotMatch(String(mock.notes), /Cambridge/);
  });

  it('rolls sections up into the three ITP reporting sections', async () => {
    const { service, createSections } = run(fullSections);
    await service.execute(USER_ID, 'attempt-1', AT);
    const rows = createSections[0]!;
    assert.deepEqual(
      rows.map((r) => [r.sectionCode, r.rawScore, r.maxScore]),
      [
        ['LISTENING_COMPREHENSION', 7, 10],
        ['STRUCTURE_WRITTEN_EXPRESSION', 31, 40],
        ['READING_COMPREHENSION', 35, 50],
      ],
    );
  });

  it('names a scoped Structure sitting with the ITP label', async () => {
    const { service, createMock } = run(fullSections.slice(3, 6));
    await service.execute(USER_ID, 'attempt-1', AT);
    assert.equal(createMock[0]!.mockType, MockType.PARTIAL);
    assert.match(String(createMock[0]!.name), /^Structure and Written Expression Timed Mock/);
  });
});

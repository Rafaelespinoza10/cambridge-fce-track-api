import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { DataSource } from 'typeorm';

import { buildPracticePartMetrics, resolveMockTrendScale } from './progress.service';
import { ProgressRepository } from '@repositories/progress/progress.repository';
import { LEVEL_BANDS } from '@lib/mocks/estimate-mock-level';

describe('progress — multi-exam (additive)', () => {
  it('labels TOEFL ITP part metrics from the practice catalog', () => {
    const at = new Date('2026-02-01T00:00:00Z');
    const { parts } = buildPracticePartMetrics('TOEFL_ITP', [
      {
        paperCode: 'STRUCTURE_WRITTEN_EXPRESSION',
        partCode: 'WRITTEN_EXPRESSION',
        completedAttempts: 2,
        correctCount: 14,
        totalCount: 20,
        averageScore: 70.004,
        lastAttemptAt: at,
      },
      {
        paperCode: 'LISTENING_COMPREHENSION',
        partCode: 'LISTENING_PART_B',
        completedAttempts: 1,
        correctCount: 3,
        totalCount: 4,
        averageScore: 75,
        lastAttemptAt: at,
      },
    ]);
    assert.deepEqual(parts[0], {
      sectionSlug: 'written-expression',
      sectionName: 'Written Expression - Identify the Error',
      skillSlug: 'structure-written-expression',
      skillName: 'Structure and Written Expression',
      completedAttempts: 2,
      correctCount: 14,
      totalCount: 20,
      averageScore: 70,
      lastAttemptAt: at.toISOString(),
    });
    assert.equal(parts[1]?.skillName, 'Listening Comprehension');
    assert.equal(parts[1]?.sectionName, 'Part B - Longer Conversations');
  });

  it('resolves the ITP mock-trend scale and keeps B2 First on Cambridge bands', () => {
    const itp = resolveMockTrendScale('TOEFL_ITP');
    assert.equal(itp?.scoreScaleMin, 310);
    assert.equal(itp?.scoreScaleMax, 677);
    assert.equal(itp?.bands.find((b) => b.level === 'B2')?.minScore, 543);
    assert.deepEqual(resolveMockTrendScale('B2_FIRST')?.bands, [...LEVEL_BANDS]);
    assert.equal(resolveMockTrendScale('IELTS'), null);
    assert.equal(resolveMockTrendScale('NOPE'), null);
  });

  it('queries part metrics scoped to the exam, with practice and listening rows', async () => {
    let sql = '';
    let params: unknown[] = [];
    const ds = {
      query: async (q: string, p: unknown[]) => {
        sql = q;
        params = p;
        return [
          {
            paperCode: 'READING_COMPREHENSION',
            partCode: 'READING_PASSAGES',
            completedAttempts: '3',
            correctCount: '20',
            totalCount: '30',
            averageScore: '66.6',
            lastAttemptAt: new Date('2026-02-01T00:00:00Z'),
          },
        ];
      },
    } as unknown as DataSource;
    const rows = await new ProgressRepository(ds).getPracticePartMetricsForExam('u1', 'TOEFL_ITP');
    assert.deepEqual(params, ['u1', 'TOEFL_ITP']);
    assert.match(sql, /ex\.exam_code = \$2/);
    assert.match(sql, /ls\.exam_code = \$2/);
    assert.equal(rows[0]?.completedAttempts, 3);
    assert.equal(rows[0]?.averageScore, 66.6);
  });
});

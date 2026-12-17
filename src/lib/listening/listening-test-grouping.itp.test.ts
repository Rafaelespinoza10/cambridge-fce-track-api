import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  deriveListeningTestTitle,
  groupListeningSourcesIntoTests,
} from './listening-test-grouping';
import type { ListeningSourceSafeDto } from '../../repositories/mocks/listening-sources.repository';
import { ListeningSourceStatus } from '../../models/enums';

function itp(id: string, partCode: string, letter: string): ListeningSourceSafeDto {
  return {
    id,
    examCode: 'TOEFL_ITP',
    paperCode: 'LISTENING_COMPREHENSION',
    partCode,
    title: `TOEFL ITP Listening — ETS Sample Part ${letter}`,
    instructions: 'Listen',
    targetLevel: null,
    videoProvider: 'kaltura',
    videoExternalId: 'ets-itp-sample',
    videoStartSeconds: 0,
    videoEndSeconds: 60,
    status: ListeningSourceStatus.ACTIVE,
    itemCount: 3,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

describe('groupListeningSourcesIntoTests — TOEFL ITP (lettered parts)', () => {
  it('orders parts A, B, C and strips the letter from the test title', () => {
    const [test] = groupListeningSourcesIntoTests([
      itp('c', 'LISTENING_PART_C', 'C'),
      itp('a', 'LISTENING_PART_A', 'A'),
      itp('b', 'LISTENING_PART_B', 'B'),
    ]);
    assert.deepEqual(
      test?.parts.map((p) => p.partCode),
      ['LISTENING_PART_A', 'LISTENING_PART_B', 'LISTENING_PART_C'],
    );
    assert.equal(test?.title, 'TOEFL ITP Listening — ETS Sample');
    assert.equal(test?.examCode, 'TOEFL_ITP');
  });

  it('leaves B2 title handling unchanged (digits, case-insensitive)', () => {
    assert.equal(deriveListeningTestTitle(['B2 First — Test 3 part 4']), 'B2 First — Test 3');
    assert.equal(deriveListeningTestTitle(['Listening Part a']), 'Listening Part a');
  });
});

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { DataSource } from 'typeorm';

import {
  ImportListeningSourceService,
  ImportListeningSourceError,
  ImportListeningSourceErrorCode,
} from './import-listening-source.service';
import type {
  ImportListeningItemInput,
  ImportListeningSourceInput,
  ListeningSourcesRepositoryPort,
} from './import-listening-source.service';

const kaltura = (externalId: string, endSeconds: number) => ({
  provider: 'kaltura' as const,
  externalId,
  partnerId: 1407311,
  uiconfId: 37033591,
  startSeconds: 0,
  endSeconds,
});

function b2Item(position: number): ImportListeningItemInput {
  return {
    position,
    prompt: `Question ${position}`,
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'c', label: 'C' },
    ],
    answerKey: { kind: 'single_choice', acceptedOptionIds: ['a'] },
    explanation: 'Because the speaker says so.',
    skillTags: ['detail'],
  };
}

function itpItem(position: number): ImportListeningItemInput {
  return {
    ...b2Item(position),
    options: [
      { id: 'A', label: 'a' },
      { id: 'B', label: 'b' },
      { id: 'C', label: 'c' },
      { id: 'D', label: 'd' },
    ],
    answerKey: { kind: 'single_choice', acceptedOptionIds: ['B'] },
    audio: kaltura(`1_item${position}`, 24),
  };
}

function b2Input(overrides: Partial<ImportListeningSourceInput> = {}): ImportListeningSourceInput {
  return {
    paperCode: 'PAPER_3',
    partCode: 'LISTENING_PART_1',
    title: 'Official B2 First Listening Sample Test 1',
    instructions: 'Listen and choose the best answer.',
    targetLevel: null,
    videoExternalId: 'dQw4w9WgXcQ',
    videoStartSeconds: 10,
    videoEndSeconds: 310,
    items: [b2Item(1), b2Item(2)],
    ...overrides,
  };
}

const ITP_PART_A: Partial<ImportListeningSourceInput> = {
  examCode: 'TOEFL_ITP',
  paperCode: 'LISTENING_COMPREHENSION',
  partCode: 'LISTENING_PART_A',
  videoProvider: 'kaltura',
  videoExternalId: 'ets-itp-l1-sample',
  videoStartSeconds: 0,
  videoEndSeconds: 164,
  items: [itpItem(1), itpItem(2)],
};

function makeService() {
  const calls = { createSource: [] as Record<string, unknown>[], createItems: [] as unknown[] };
  const repo: ListeningSourcesRepositoryPort = {
    createSource: async (data) => {
      calls.createSource.push(data as Record<string, unknown>);
      return { id: 'source-1', created_at: new Date('2026-01-01T00:00:00Z') };
    },
    createItems: async (sourceId, items) => {
      calls.createItems.push({ sourceId, items });
    },
  };
  const service = new ImportListeningSourceService({} as DataSource, {
    listeningSources: () => repo,
  });
  return { service, calls };
}

function assertInvalid(err: unknown): true {
  assert.ok(err instanceof ImportListeningSourceError);
  assert.equal(err.code, ImportListeningSourceErrorCode.INVALID_INPUT);
  return true;
}

describe('ImportListeningSourceService — multi-exam (additive)', () => {
  it('sends exactly the pre-existing createSource payload for a B2 First import', async () => {
    const { service, calls } = makeService();
    const result = await service.execute(b2Input());
    assert.deepEqual(Object.keys(calls.createSource[0]!).sort(), [
      'examCode',
      'instructions',
      'paperCode',
      'partCode',
      'targetLevel',
      'title',
      'videoEndSeconds',
      'videoExternalId',
      'videoStartSeconds',
    ]);
    assert.equal(result.examCode, 'B2_FIRST');
    assert.equal(result.videoProvider, 'youtube');
    const items = (calls.createItems[0] as { items: object[] }).items;
    assert.ok(items.every((item) => !('audio' in item)));
  });

  it('imports a TOEFL ITP part with Kaltura per-question audio and attribution', async () => {
    const { service, calls } = makeService();
    const result = await service.execute(
      b2Input({
        ...ITP_PART_A,
        audio: kaltura('1_dirs', 93),
        sourceUrl: 'https://example.org/sample',
        attribution: 'Sample questions (c) ETS',
      }),
    );
    assert.equal(result.examCode, 'TOEFL_ITP');
    assert.equal(result.videoProvider, 'kaltura');
    const created = calls.createSource[0]!;
    assert.equal(created.examCode, 'TOEFL_ITP');
    assert.equal(created.videoProvider, 'kaltura');
    assert.equal((created.audio as { externalId: string }).externalId, '1_dirs');
    const items = (calls.createItems[0] as { items: { audio?: { externalId: string } }[] }).items;
    assert.equal(items[1]?.audio?.externalId, '1_item2');
  });

  it('rejects Kaltura for B2 First, B2 papers for ITP, unknown exams and malformed audio/urls', async () => {
    const { service, calls } = makeService();
    const cases: Partial<ImportListeningSourceInput>[] = [
      { videoProvider: 'kaltura' },
      { examCode: 'TOEFL_ITP' },
      { examCode: 'NOPE' },
      { examCode: 'C1_ADVANCED' },
      {
        ...ITP_PART_A,
        audio: { provider: 'kaltura', externalId: '1_x', startSeconds: 0, endSeconds: 5 },
      },
      { ...ITP_PART_A, items: [{ ...itpItem(1), audio: kaltura('bad id!', 5) }] },
      { ...ITP_PART_A, sourceUrl: 'javascript:alert(1)' },
      { ...ITP_PART_A, videoProvider: 'vimeo' },
    ];
    for (const overrides of cases) {
      await assert.rejects(
        () => service.execute(b2Input(overrides)),
        assertInvalid,
        JSON.stringify(overrides).slice(0, 80),
      );
    }
    assert.equal(calls.createSource.length, 0);
  });
});

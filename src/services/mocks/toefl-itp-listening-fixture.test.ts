import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { DataSource } from 'typeorm';

import { ImportListeningSourceService } from './import-listening-source.service';
import type { ImportListeningSourceInput } from './import-listening-source.service';

// The curated ITP Listening fixture is generated from ETS's public sample page
// by scripts/fetch-toefl-itp-ets-listening.ts. This test guarantees it stays
// importable through the exact validation POST /admin/listening-sources runs.
const FIXTURE = path.resolve(
  __dirname,
  '../../../scripts/fixtures/listening-tests/toefl-itp/ets-level1-sample.json',
);

describe('TOEFL ITP curated Listening fixture', () => {
  const parts = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')) as ImportListeningSourceInput[];

  it('covers Parts A, B and C with 10 four-option questions, each with its own audio clip', () => {
    assert.deepEqual(
      parts.map((p) => p.partCode),
      ['LISTENING_PART_A', 'LISTENING_PART_B', 'LISTENING_PART_C'],
    );
    const items = parts.flatMap((p) => p.items);
    assert.equal(items.length, 10);
    for (const item of items) {
      assert.equal(item.options?.length, 4);
      assert.ok(item.audio, `item ${item.prompt} has no audio`);
      assert.ok(item.prompt.endsWith('?'));
      assert.ok(!/^Question \d/.test(item.prompt));
    }
    // Every part shares one test key, so the three parts group as one test.
    assert.equal(new Set(parts.map((p) => p.videoExternalId)).size, 1);
  });

  it('passes ImportListeningSourceService validation for every part', async () => {
    const created: unknown[] = [];
    const service = new ImportListeningSourceService({} as DataSource, {
      listeningSources: () => ({
        createSource: async (data) => {
          created.push(data);
          return { id: `s${created.length}`, created_at: new Date() };
        },
        createItems: async () => undefined,
      }),
    });
    for (const part of parts) {
      const result = await service.execute(part);
      assert.equal(result.examCode, 'TOEFL_ITP');
      assert.equal(result.videoProvider, 'kaltura');
    }
    assert.equal(created.length, 3);
  });
});

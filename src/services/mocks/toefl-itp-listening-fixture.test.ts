import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { DataSource } from 'typeorm';

import { ImportListeningSourceService } from './import-listening-source.service';
import type { ImportListeningSourceInput } from './import-listening-source.service';

// Every curated TOEFL ITP Listening test in this folder (one JSON file per
// test, parts A-C sharing one YouTube video). This guarantees each file stays
// importable through the exact validation POST /admin/listening-sources runs
// and keeps the shape a full ITP Listening section needs.
// scripts/fixtures/ is gitignored (curated third-party content stays local,
// like the B2 First fixtures), so on CI or a fresh clone there is nothing to
// check and the suite is skipped.
const DIR = path.resolve(__dirname, '../../../scripts/fixtures/listening-tests/toefl-itp');
const FILES = fs.existsSync(DIR)
  ? fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith('.json'))
      .sort()
  : [];

function importService(created: unknown[]) {
  return new ImportListeningSourceService({} as DataSource, {
    listeningSources: () => ({
      createSource: async (data) => {
        created.push(data);
        return { id: `s${created.length}`, created_at: new Date() };
      },
      createItems: async () => undefined,
    }),
  });
}

describe('TOEFL ITP curated Listening fixtures', { skip: FILES.length === 0 }, () => {
  for (const file of FILES) {
    describe(file, () => {
      const parts = JSON.parse(
        fs.readFileSync(path.join(DIR, file), 'utf8'),
      ) as ImportListeningSourceInput[];

      it('has Parts A, B and C on one video, in order, with non-overlapping ranges', () => {
        assert.deepEqual(
          parts.map((p) => p.partCode),
          ['LISTENING_PART_A', 'LISTENING_PART_B', 'LISTENING_PART_C'],
        );
        assert.equal(new Set(parts.map((p) => p.videoExternalId)).size, 1);
        for (let i = 1; i < parts.length; i += 1) {
          assert.ok(parts[i]!.videoStartSeconds >= parts[i - 1]!.videoEndSeconds, file);
        }
      });

      it('has four A-D options per question and one answer from them', () => {
        for (const item of parts.flatMap((p) => p.items)) {
          assert.deepEqual(
            item.options?.map((o) => o.id),
            ['A', 'B', 'C', 'D'],
          );
          assert.ok(item.answerKey.kind === 'single_choice');
        }
      });

      it('passes ImportListeningSourceService validation for every part', async () => {
        const created: unknown[] = [];
        const service = importService(created);
        for (const part of parts) {
          const result = await service.execute({
            ...part,
            // The import script normalizes a watch URL to the bare id first.
            videoExternalId:
              new URL(part.videoExternalId).searchParams.get('v') ?? part.videoExternalId,
          });
          assert.equal(result.examCode, 'TOEFL_ITP');
        }
        assert.equal(created.length, 3);
      });
    });
  }
});

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import {
  estimateToeflItpLevel,
  estimateToeflItpResult,
  estimateToeflItpScore,
} from './estimate-toefl-itp-result';

describe('TOEFL ITP score estimate', () => {
  it('maps 0-100% linearly onto 310-677 and clamps out-of-range input', () => {
    assert.equal(estimateToeflItpScore(0), 310);
    assert.equal(estimateToeflItpScore(100), 677);
    assert.equal(estimateToeflItpScore(50), 494);
    assert.equal(estimateToeflItpScore(-20), 310);
    assert.equal(estimateToeflItpScore(140), 677);
  });

  it('is monotonic', () => {
    let previous = 0;
    for (let p = 0; p <= 100; p += 1) {
      const score = estimateToeflItpScore(p);
      assert.ok(score >= previous);
      previous = score;
    }
  });

  it('assigns CEFR levels at the ETS cut scores', () => {
    assert.equal(estimateToeflItpLevel(336), 'A1');
    assert.equal(estimateToeflItpLevel(337), 'A2');
    assert.equal(estimateToeflItpLevel(459), 'A2');
    assert.equal(estimateToeflItpLevel(460), 'B1');
    assert.equal(estimateToeflItpLevel(542), 'B1');
    assert.equal(estimateToeflItpLevel(543), 'B2');
    assert.equal(estimateToeflItpLevel(626), 'B2');
    assert.equal(estimateToeflItpLevel(627), 'C1');
    assert.equal(estimateToeflItpLevel(677), 'C1');
  });

  it('returns score and level together', () => {
    assert.deepEqual(estimateToeflItpResult(100), { estimatedScore: 677, estimatedLevel: 'C1' });
    assert.deepEqual(estimateToeflItpResult(0), { estimatedScore: 310, estimatedLevel: 'A1' });
  });
});

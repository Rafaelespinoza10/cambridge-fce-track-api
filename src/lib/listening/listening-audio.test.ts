import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { isListeningAudioClip } from './listening-audio';

const base = {
  provider: 'kaltura',
  externalId: '1_fe2undna',
  partnerId: 1,
  uiconfId: 2,
  startSeconds: 0,
  endSeconds: 24,
};

describe('isListeningAudioClip', () => {
  it('accepts kaltura and youtube clips', () => {
    assert.ok(isListeningAudioClip(base));
    assert.ok(
      isListeningAudioClip({
        provider: 'youtube',
        externalId: 'dQw4w9WgXcQ',
        startSeconds: 5,
        endSeconds: 60,
        label: 'Part 1',
      }),
    );
  });

  it('rejects unsafe ids, bad ranges, unknown keys and providers', () => {
    for (const bad of [
      { ...base, externalId: '"><script>' },
      { ...base, endSeconds: 0 },
      { ...base, startSeconds: -1 },
      { ...base, partnerId: undefined },
      { ...base, extra: true },
      { ...base, provider: 'mp3' },
      { provider: 'youtube', externalId: 'x', startSeconds: 0, endSeconds: 2, partnerId: 1 },
      null,
      [],
    ]) {
      assert.equal(isListeningAudioClip(bad), false, JSON.stringify(bad));
    }
  });
});

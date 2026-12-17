import type { ListeningAudioClip } from '@models/listening-audio-types';

const PROVIDERS = new Set(['kaltura', 'youtube']);
const EXTERNAL_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const LABEL_MAX_LENGTH = 120;

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Strict shape check for a curated audio clip. Ids are restricted to a safe
 * character set because clients interpolate them into an embed URL.
 */
export function isListeningAudioClip(value: unknown): value is ListeningAudioClip {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const clip = value as Record<string, unknown>;
  const allowed = new Set([
    'provider',
    'externalId',
    'partnerId',
    'uiconfId',
    'startSeconds',
    'endSeconds',
    'label',
  ]);
  if (Object.keys(clip).some((key) => !allowed.has(key))) return false;
  if (typeof clip.provider !== 'string' || !PROVIDERS.has(clip.provider)) return false;
  if (typeof clip.externalId !== 'string' || !EXTERNAL_ID_PATTERN.test(clip.externalId)) {
    return false;
  }
  if (
    typeof clip.startSeconds !== 'number' ||
    !Number.isInteger(clip.startSeconds) ||
    clip.startSeconds < 0
  ) {
    return false;
  }
  if (
    typeof clip.endSeconds !== 'number' ||
    !Number.isInteger(clip.endSeconds) ||
    clip.endSeconds <= clip.startSeconds
  ) {
    return false;
  }
  if (clip.provider === 'kaltura') {
    if (!isPositiveInteger(clip.partnerId) || !isPositiveInteger(clip.uiconfId)) return false;
  } else if (clip.partnerId !== undefined || clip.uiconfId !== undefined) {
    return false;
  }
  if (
    clip.label !== undefined &&
    (typeof clip.label !== 'string' || clip.label.length > LABEL_MAX_LENGTH)
  ) {
    return false;
  }
  return true;
}

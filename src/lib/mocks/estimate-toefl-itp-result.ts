import { EnglishLevel } from '@models/enums';

/**
 * Rough, clearly-labeled ESTIMATE of a TOEFL ITP Level 1 total score — never
 * an official ETS score. ETS scores each test form through its own
 * equating, and the raw-to-scaled conversion tables are not public, so this
 * cannot be exact. What IS public (ets.org): the total scale is 310-677 and
 * the CEFR cut scores of the 2011 standard-setting study (A2 337, B1 460,
 * B2 543) plus ETS's estimated C1 cut (627). ETS pages show a second,
 * different cut set (A2 343, B1 433, C1 620) with the same B2 543 — which is
 * current could not be confirmed, so the 2011-study set is used and B2 (the
 * one cut both agree on) is the reliable boundary.
 *
 * The score itself is a straight linear mapping of the overall percentage
 * onto 310-677: deliberately simple and honest, with no invented anchors.
 */

export const TOEFL_ITP_SCALE_MIN = 310;
export const TOEFL_ITP_SCALE_MAX = 677;

interface ItpLevelCut {
  level: EnglishLevel;
  minScore: number;
}

/** Descending, so the first cut a score reaches is its level. Below A2 reports A1. */
const ITP_LEVEL_CUTS: readonly ItpLevelCut[] = [
  { level: EnglishLevel.C1, minScore: 627 },
  { level: EnglishLevel.B2, minScore: 543 },
  { level: EnglishLevel.B1, minScore: 460 },
  { level: EnglishLevel.A2, minScore: 337 },
];

/** The same cuts as ranges, for chart reference bands (mirrors LEVEL_BANDS for B2 First). */
export const TOEFL_ITP_LEVEL_BANDS: readonly {
  level: EnglishLevel;
  minScore: number;
  maxScore: number;
}[] = [
  { level: EnglishLevel.A1, minScore: TOEFL_ITP_SCALE_MIN, maxScore: 336 },
  { level: EnglishLevel.A2, minScore: 337, maxScore: 459 },
  { level: EnglishLevel.B1, minScore: 460, maxScore: 542 },
  { level: EnglishLevel.B2, minScore: 543, maxScore: 626 },
  { level: EnglishLevel.C1, minScore: 627, maxScore: TOEFL_ITP_SCALE_MAX },
];

export function estimateToeflItpScore(overallPercentage: number): number {
  const p = Math.max(0, Math.min(100, overallPercentage));
  return Math.round(
    TOEFL_ITP_SCALE_MIN + (p / 100) * (TOEFL_ITP_SCALE_MAX - TOEFL_ITP_SCALE_MIN),
  );
}

export function estimateToeflItpLevel(score: number): EnglishLevel {
  return ITP_LEVEL_CUTS.find((cut) => score >= cut.minScore)?.level ?? EnglishLevel.A1;
}

export function estimateToeflItpResult(overallPercentage: number): {
  estimatedScore: number;
  estimatedLevel: EnglishLevel;
} {
  const estimatedScore = estimateToeflItpScore(overallPercentage);
  return { estimatedScore, estimatedLevel: estimateToeflItpLevel(estimatedScore) };
}

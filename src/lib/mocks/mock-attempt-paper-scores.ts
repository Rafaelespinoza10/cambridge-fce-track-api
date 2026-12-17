import { MockAttemptSectionStatus } from '@models/enums';
import type { MockAttemptSection } from '@models/MockAttemptSection';
import { roundToTwoDecimals } from '@lib/practice/practice-attempt-grading';
import { findMockAttemptSectionCatalogEntry } from './mock-attempt-catalog';

/**
 * Shared by SubmitMockAttemptService (to persist the finished MockTest's
 * paper-level rollup) and GetMockAttemptResultService (to display it) — the
 * one place MOCK_ATTEMPT_SECTION_CATALOG's `scoreGroup` field actually gets
 * consumed, so the two callers can never compute it differently.
 */

export type MockAttemptPaperGroup = 'reading' | 'useOfEnglish' | 'writing' | 'listening';

export interface MockAttemptPaperScoreDto {
  rawScore: number;
  maxScore: number;
  /** null when no section in this group has been completed yet (e.g. an abandoned attempt). */
  percentage: number | null;
}

const PAPER_GROUPS: MockAttemptPaperGroup[] = ['reading', 'useOfEnglish', 'writing', 'listening'];

/**
 * The groups that make up a full sitting of each exam. TOEFL ITP has no
 * Writing; its Structure and Written Expression section uses the grammar
 * group ('useOfEnglish').
 */
const PAPER_GROUPS_BY_EXAM: Readonly<Record<string, readonly MockAttemptPaperGroup[]>> = {
  B2_FIRST: PAPER_GROUPS,
  TOEFL_ITP: ['listening', 'useOfEnglish', 'reading'],
};

export function getPaperGroupsForExam(examCode: string): readonly MockAttemptPaperGroup[] {
  return Object.prototype.hasOwnProperty.call(PAPER_GROUPS_BY_EXAM, examCode)
    ? PAPER_GROUPS_BY_EXAM[examCode]!
    : PAPER_GROUPS;
}

const PAPER_GROUP_LABELS_BY_EXAM: Readonly<
  Record<string, Partial<Record<MockAttemptPaperGroup, string>>>
> = {
  TOEFL_ITP: {
    listening: 'Listening Comprehension',
    useOfEnglish: 'Structure and Written Expression',
    reading: 'Reading Comprehension',
  },
};

/** Per-exam display label for a group, or undefined to use the caller's default. */
export function getPaperGroupLabelForExam(
  examCode: string,
  group: MockAttemptPaperGroup,
): string | undefined {
  return PAPER_GROUP_LABELS_BY_EXAM[examCode]?.[group];
}

function emptyPaperScore(): MockAttemptPaperScoreDto {
  return { rawScore: 0, maxScore: 0, percentage: null };
}

export function computeMockAttemptPaperScores(
  sections: MockAttemptSection[],
): Record<MockAttemptPaperGroup, MockAttemptPaperScoreDto> {
  const scores: Record<MockAttemptPaperGroup, MockAttemptPaperScoreDto> = {
    reading: emptyPaperScore(),
    useOfEnglish: emptyPaperScore(),
    writing: emptyPaperScore(),
    listening: emptyPaperScore(),
  };

  for (const section of sections) {
    if (section.status !== MockAttemptSectionStatus.COMPLETED) continue;
    if (section.raw_score === null || section.max_score === null) continue;

    const catalogEntry = findMockAttemptSectionCatalogEntry(section.section_code);
    if (catalogEntry === undefined) continue;

    const group = scores[catalogEntry.scoreGroup];
    group.rawScore += Number(section.raw_score);
    group.maxScore += Number(section.max_score);
  }

  for (const group of PAPER_GROUPS) {
    const score = scores[group];
    score.percentage =
      score.maxScore > 0 ? roundToTwoDecimals((score.rawScore / score.maxScore) * 100) : null;
  }

  return scores;
}

/**
 * Overall percentage across whatever papers were actually covered — never
 * an average over all 4 groups. Padding a missing group in with `?? 0` would
 * score every unattempted paper as a zero, dragging a genuinely strong
 * single-paper sitting (e.g. Use of English only) down to a near-bottom-of-
 * scale estimate instead of reporting none. `null` only when nothing at all
 * was completed. Shared by SubmitMockAttemptService (persists the estimate)
 * and GetMockAttemptResultService (displays it) for the same reason
 * computeMockAttemptPaperScores is shared: so neither can drift from the
 * other's idea of "how much of the exam did this cover".
 */
export function computeCoveredOverallPercentage(
  scores: Record<MockAttemptPaperGroup, MockAttemptPaperScoreDto>,
  groups: readonly MockAttemptPaperGroup[] = PAPER_GROUPS,
): number | null {
  const covered = groups.map((group) => scores[group].percentage).filter(
    (p): p is number => p !== null,
  );
  if (covered.length === 0) return null;
  return covered.reduce((sum, p) => sum + p, 0) / covered.length;
}

export { PAPER_GROUPS };

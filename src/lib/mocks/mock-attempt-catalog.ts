import { MockAttemptSectionContentType, WritingTaskType } from '@models/enums';

/**
 * Single source of truth for what a live, timed full-mock section actually
 * is — which MOCK_EXAM_CATALOG section code (mock-exam-catalog.ts) maps to
 * which content-generation mechanism, which real exam/paper/part code that
 * generation call needs, how long the section's timer runs, and which of the
 * 4 MockTest score fields it rolls up into. Deliberately separate from
 * MOCK_EXAM_CATALOG (that one is the historical reporting catalog used by
 * manual mock registration) and from PRACTICE_EXAM_CATALOG (that one is
 * task-level, keyed by taskType, with no notion of "one attempt spanning a
 * whole exam").
 *
 * Speaking is excluded entirely — not part of this feature yet.
 *
 * Per-part minutes are each part's own standalone timer, not a slice of the
 * real paper's combined budget (Reading & Use of English is 75 minutes
 * combined on the real exam; a real student self-paces across all 7 parts).
 * Giving each part its own realistic timer here means the sum can exceed 75
 * minutes — an intentional, documented approximation, same spirit as
 * PRACTICE_EXAM_CATALOG's own defaultDurationMinutes comments.
 */

export interface MockAttemptSectionCatalogEntry {
  sectionCode: string;
  contentType: MockAttemptSectionContentType;
  examCode: string;
  paperCode: string;
  partCode: string;
  /** Only for contentType 'practice_exercise' — matches GENERATABLE_PARTS' key. */
  taskType?: string;
  /** Only for contentType 'writing_task' — a fixed type (Part 1) or a pool to pick randomly from (Part 2). */
  writingTaskTypes?: readonly WritingTaskType[];
  /** Which MockTest/MockSectionScore aggregate this section's score rolls up into. */
  scoreGroup: 'reading' | 'useOfEnglish' | 'writing' | 'listening';
  defaultDurationMinutes: number;
  /** Only for contentType 'practice_exercise': overrides the practice catalog's default item count. */
  itemCount?: number;
  /**
   * When set, finished attempts store one MockSectionScore per reporting code
   * (summing its sections) instead of one per section. Unset for B2 First,
   * whose section codes already are its MOCK_EXAM_CATALOG codes.
   */
  reportingSectionCode?: string;
}

export const MOCK_ATTEMPT_SECTION_CATALOG: readonly MockAttemptSectionCatalogEntry[] = [
  {
    sectionCode: 'uoe-part-1',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'UOE_PART_1',
    taskType: 'multiple_choice_cloze',
    scoreGroup: 'useOfEnglish',
    defaultDurationMinutes: 15,
  },
  {
    sectionCode: 'uoe-part-2',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'UOE_PART_2',
    taskType: 'open_cloze',
    scoreGroup: 'useOfEnglish',
    defaultDurationMinutes: 15,
  },
  {
    sectionCode: 'uoe-part-3',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'UOE_PART_3',
    taskType: 'word_formation',
    scoreGroup: 'useOfEnglish',
    defaultDurationMinutes: 15,
  },
  {
    sectionCode: 'uoe-part-4',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'UOE_PART_4',
    taskType: 'key_word_transformation',
    scoreGroup: 'useOfEnglish',
    defaultDurationMinutes: 20,
  },
  {
    sectionCode: 'reading-part-5',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'READING_PART_5',
    taskType: 'multiple_choice',
    scoreGroup: 'reading',
    defaultDurationMinutes: 12,
  },
  {
    sectionCode: 'reading-part-6',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'READING_PART_6',
    taskType: 'gapped_text',
    scoreGroup: 'reading',
    defaultDurationMinutes: 12,
  },
  {
    sectionCode: 'reading-part-7',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_1',
    partCode: 'READING_PART_7',
    taskType: 'multiple_matching',
    scoreGroup: 'reading',
    defaultDurationMinutes: 15,
  },
  {
    sectionCode: 'writing-part-1',
    contentType: MockAttemptSectionContentType.WRITING_TASK,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_2',
    partCode: 'WRITING_PART_1',
    writingTaskTypes: [WritingTaskType.ESSAY],
    scoreGroup: 'writing',
    defaultDurationMinutes: 40,
  },
  {
    sectionCode: 'writing-part-2',
    contentType: MockAttemptSectionContentType.WRITING_TASK,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_2',
    partCode: 'WRITING_PART_2',
    writingTaskTypes: [
      WritingTaskType.ARTICLE,
      WritingTaskType.EMAIL,
      WritingTaskType.REPORT,
      WritingTaskType.REVIEW,
    ],
    scoreGroup: 'writing',
    defaultDurationMinutes: 40,
  },
  {
    sectionCode: 'listening-part-1',
    contentType: MockAttemptSectionContentType.LISTENING,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_3',
    partCode: 'LISTENING_PART_1',
    scoreGroup: 'listening',
    defaultDurationMinutes: 10,
  },
  {
    sectionCode: 'listening-part-2',
    contentType: MockAttemptSectionContentType.LISTENING,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_3',
    partCode: 'LISTENING_PART_2',
    scoreGroup: 'listening',
    defaultDurationMinutes: 12,
  },
  {
    sectionCode: 'listening-part-3',
    contentType: MockAttemptSectionContentType.LISTENING,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_3',
    partCode: 'LISTENING_PART_3',
    scoreGroup: 'listening',
    defaultDurationMinutes: 10,
  },
  {
    sectionCode: 'listening-part-4',
    contentType: MockAttemptSectionContentType.LISTENING,
    examCode: 'B2_FIRST',
    paperCode: 'PAPER_3',
    partCode: 'LISTENING_PART_4',
    scoreGroup: 'listening',
    defaultDurationMinutes: 12,
  },
] as const;


/**
 * TOEFL ITP Level 1 timed mock, in real exam order (Listening, Structure and
 * Written Expression, Reading). Item counts and times follow ETS's published
 * section totals: Structure + Written Expression = 15 + 25 items in 25 min,
 * Reading = 55 min (12 generated passages x 4 = 48 items, see itpReadingPassage). Written Expression is split
 * into two generated blocks only to keep each LLM call small; the
 * 'useOfEnglish' score group (the grammar paper) pools unused time across all
 * three blocks, exactly like the real single 25-minute section.
 *
 * Listening is curated, not generated: each part plays a curated YouTube
 * test (see scripts/fixtures/listening-tests/toefl-itp/, 30/8/12 items). `reportingSectionCode` rolls the
 * fine-grained sections up into MOCK_EXAM_CATALOG's three ITP sections when
 * the finished attempt is saved as a MockTest.
 */
const ITP = 'TOEFL_ITP';
const ITP_LISTENING = 'LISTENING_COMPREHENSION';
const ITP_STRUCTURE = 'STRUCTURE_WRITTEN_EXPRESSION';
const ITP_READING = 'READING_COMPREHENSION';

/**
 * Reading: 12 passages x 4 questions = 48 items (the real section has 50 in
 * 5-6 longer passages). Each passage is one LLM call, and 4 questions is what
 * fits the request budget. 7 x 5 min + 5 x 4 min = the real 55 minutes.
 */
function itpReadingPassage(n: number): MockAttemptSectionCatalogEntry {
  return {
    sectionCode: `itp-reading-passage-${n}`,
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: ITP,
    paperCode: ITP_READING,
    partCode: 'READING_PASSAGES',
    taskType: 'reading_passage_mcq',
    itemCount: 4,
    scoreGroup: 'reading',
    reportingSectionCode: ITP_READING,
    defaultDurationMinutes: n <= 7 ? 5 : 4,
  };
}

/**
 * The audio paces Listening, so each part's timer must cover a full curated
 * recording of that part plus time to answer its last question. Longest
 * curated parts so far: A 14:51, B 6:19, C 11:41. 36 minutes in all (the real
 * section is ~35): a minute of slack is better than cutting the audio.
 */
const ITP_LISTENING_MINUTES: Readonly<Record<'A' | 'B' | 'C', number>> = { A: 16, B: 7, C: 13 };

export const TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG: readonly MockAttemptSectionCatalogEntry[] = [
  ...(['A', 'B', 'C'] as const).map(
    (letter): MockAttemptSectionCatalogEntry => ({
      sectionCode: `itp-listening-part-${letter.toLowerCase()}`,
      contentType: MockAttemptSectionContentType.LISTENING,
      examCode: ITP,
      paperCode: ITP_LISTENING,
      partCode: `LISTENING_PART_${letter}`,
      scoreGroup: 'listening',
      reportingSectionCode: ITP_LISTENING,
      defaultDurationMinutes: ITP_LISTENING_MINUTES[letter],
    }),
  ),
  {
    sectionCode: 'itp-structure',
    contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
    examCode: ITP,
    paperCode: ITP_STRUCTURE,
    partCode: 'STRUCTURE',
    taskType: 'incomplete_sentence',
    itemCount: 15,
    scoreGroup: 'useOfEnglish',
    reportingSectionCode: ITP_STRUCTURE,
    defaultDurationMinutes: 9,
  },
  ...[1, 2].map(
    (n): MockAttemptSectionCatalogEntry => ({
      sectionCode: `itp-written-expression-${n}`,
      contentType: MockAttemptSectionContentType.PRACTICE_EXERCISE,
      examCode: ITP,
      paperCode: ITP_STRUCTURE,
      partCode: 'WRITTEN_EXPRESSION',
      taskType: 'error_identification',
      itemCount: n === 1 ? 13 : 12,
      scoreGroup: 'useOfEnglish',
      reportingSectionCode: ITP_STRUCTURE,
      defaultDurationMinutes: 8,
    }),
  ),
  ...Array.from({ length: 12 }, (_, i) => itpReadingPassage(i + 1)),
];

const SECTION_CATALOG_BY_EXAM: Readonly<Record<string, readonly MockAttemptSectionCatalogEntry[]>> = {
  B2_FIRST: MOCK_ATTEMPT_SECTION_CATALOG,
  TOEFL_ITP: TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG,
};

/** Exams that support live timed mocks. */
export function hasMockAttemptCatalog(examCode: string): boolean {
  return Object.prototype.hasOwnProperty.call(SECTION_CATALOG_BY_EXAM, examCode);
}

export function getMockAttemptSectionCatalogForExam(
  examCode: string,
): readonly MockAttemptSectionCatalogEntry[] {
  return hasMockAttemptCatalog(examCode) ? SECTION_CATALOG_BY_EXAM[examCode]! : [];
}

export function getMockAttemptSectionCatalog(): readonly MockAttemptSectionCatalogEntry[] {
  return MOCK_ATTEMPT_SECTION_CATALOG;
}

/** Section codes are unique across exams (ITP ones are prefixed `itp-`), so no exam is needed. */
export function findMockAttemptSectionCatalogEntry(
  sectionCode: string,
): MockAttemptSectionCatalogEntry | undefined {
  return (
    MOCK_ATTEMPT_SECTION_CATALOG.find((entry) => entry.sectionCode === sectionCode) ??
    TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.find((entry) => entry.sectionCode === sectionCode)
  );
}

/**
 * What a learner can sit in one go. `full` is the whole 13-section paper set;
 * the rest are the four score groups the catalog already tags every section
 * with, so scoping needs no new taxonomy and no migration.
 *
 * Reading and Use of English are separate options even though Cambridge ships
 * them as one paper (PAPER_1): they are distinct skills, they are scored
 * separately here, and practising one without the other is exactly the point
 * of this feature.
 */
export type MockAttemptScope =
  | 'full'
  | 'reading'
  | 'use_of_english'
  | 'writing'
  | 'listening'
  /** TOEFL ITP only: Structure and Written Expression. */
  | 'structure';

export const MOCK_ATTEMPT_SCOPES: readonly MockAttemptScope[] = [
  'full',
  'reading',
  'use_of_english',
  'writing',
  'listening',
] as const;

/** The API speaks snake_case; the catalog's scoreGroup is camelCase. */
const SCORE_GROUP_BY_SCOPE: Record<
  Exclude<MockAttemptScope, 'full'>,
  MockAttemptSectionCatalogEntry['scoreGroup']
> = {
  reading: 'reading',
  use_of_english: 'useOfEnglish',
  writing: 'writing',
  listening: 'listening',
  structure: 'useOfEnglish',
};

/** B2 First keeps exactly MOCK_ATTEMPT_SCOPES; every other exam lists its own. */
const SCOPES_BY_EXAM: Readonly<Record<string, readonly MockAttemptScope[]>> = {
  B2_FIRST: MOCK_ATTEMPT_SCOPES,
  TOEFL_ITP: ['full', 'listening', 'structure', 'reading'],
};

export function getMockAttemptScopesForExam(examCode: string): readonly MockAttemptScope[] {
  return Object.prototype.hasOwnProperty.call(SCOPES_BY_EXAM, examCode)
    ? SCOPES_BY_EXAM[examCode]!
    : [];
}

export function isMockAttemptScope(
  value: unknown,
  examCode: string = 'B2_FIRST',
): value is MockAttemptScope {
  return (
    typeof value === 'string' &&
    getMockAttemptScopesForExam(examCode).includes(value as MockAttemptScope)
  );
}

/**
 * The sections a given scope sits, in catalog order — which is exam order, and
 * which the runner relies on to walk sections one at a time.
 */
export function getMockAttemptSectionCatalogForScope(
  scope: MockAttemptScope,
  examCode: string = 'B2_FIRST',
): readonly MockAttemptSectionCatalogEntry[] {
  const catalog = getMockAttemptSectionCatalogForExam(examCode);
  if (scope === 'full') return catalog;
  const group = SCORE_GROUP_BY_SCOPE[scope];
  return catalog.filter((entry) => entry.scoreGroup === group);
}

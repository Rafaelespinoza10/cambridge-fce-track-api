import type { EnglishLevel } from '@models/enums';
import type { PracticeExamCatalogEntry } from '../practice/practice-exam-catalog';

/**
 * Everything the app needs to know about one exam, in one place. Services
 * ask the registry (exam-registry.ts) for this instead of comparing against
 * a hardcoded exam code, so adding a paper/exam is a data change.
 */

export type ExamFamily = 'cambridge' | 'toefl';

export interface ExamCapabilities {
  /** At least one practice part can be AI-generated. */
  generation: boolean;
  /** Some paper needs rubric/LLM grading (e.g. Cambridge Writing). */
  llmGraded: boolean;
  listening: boolean;
  speaking: boolean;
  /** Grounding via the Cambridge Knowledge Base is available. */
  knowledgeBase: boolean;
}

export interface ExamScoring {
  /** Human-readable scale, e.g. 'Cambridge English Scale 100-190'. */
  scaleLabel: string;
  min: number;
  max: number;
  /**
   * Maps an overall mock percentage (0-100) to an ESTIMATED score + level.
   * Absent when the exam has no published approximation to interpolate —
   * callers then report no estimate (null), never invent one.
   */
  estimate?: (overallPercentage: number) => ExamScoreEstimate;
  /** CEFR reference bands on this exam's scale, for trend charts. */
  levelBands?: readonly { level: EnglishLevel; minScore: number; maxScore: number }[];
}

export interface ExamScoreEstimate {
  estimatedScore: number;
  estimatedLevel: EnglishLevel;
}

/** Wording injected into LLM prompts so prompt files stay exam-agnostic. */
export interface ExamPromptNames {
  /** Full name, e.g. 'Cambridge B2 First (FCE)'. */
  name: string;
  /** Name without the nickname, e.g. 'Cambridge B2 First'. */
  shortName: string;
  /** Exam body used as an adjective, e.g. 'Cambridge' or 'ETS'. */
  board: string;
  /** Brand learners call the exam by, e.g. 'Cambridge' or 'TOEFL' ("TOEFL exam preparation"). */
  brand: string;
  /** e.g. 'British' or 'American'. */
  englishVariant: string;
  /** What generated practice exercises are called, e.g. 'Reading and Use of English'. */
  exerciseScope: string;
  /** Daily session: what kind of vocabulary the sentence-writing targets are. */
  vocabularyFocus: string;
  /** Daily session grading: the standard a correct usage must meet. */
  usageStandard: string;
}

/** Where curated Listening content lives for this exam. */
export interface ExamListeningConfig {
  /** The practice-catalog paper that holds the Listening parts. */
  paperCode: string;
  /** Part codes in exam order (used to order parts inside a grouped test). */
  partOrder: readonly string[];
  /** Media providers an admin may curate for this exam. */
  providers: readonly ('youtube' | 'kaltura')[];
  /** Most questions one curated part may hold (TOEFL ITP Part A has 30). */
  maxItemsPerPart: number;
}

export interface ExamDefinition {
  code: string;
  label: string;
  family: ExamFamily;
  /** Name injected in LLM prompts, e.g. 'Cambridge B2 First'. */
  contentLabel: string;
  prompt: ExamPromptNames;
  scoring: ExamScoring;
  topics: readonly string[];
  capabilities: ExamCapabilities;
  listening?: ExamListeningConfig;
  /** The practice catalog entry (papers/parts/task types) for this exam. */
  practice: PracticeExamCatalogEntry;
}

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
}

/** Wording injected into LLM prompts so prompt files stay exam-agnostic. */
export interface ExamPromptNames {
  /** Full name, e.g. 'Cambridge B2 First (FCE)'. */
  name: string;
  /** Name without the nickname, e.g. 'Cambridge B2 First'. */
  shortName: string;
  /** Exam body used as an adjective, e.g. 'Cambridge' or 'ETS'. */
  board: string;
  /** e.g. 'British' or 'American'. */
  englishVariant: string;
  /** What generated practice exercises are called, e.g. 'Reading and Use of English'. */
  exerciseScope: string;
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
  /** The practice catalog entry (papers/parts/task types) for this exam. */
  practice: PracticeExamCatalogEntry;
}

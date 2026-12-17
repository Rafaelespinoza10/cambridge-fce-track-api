import { TargetExam } from '@models/enums';
import { EXAM_TOPICS } from '../shared/exam-topics';
import { PRACTICE_EXAM_CATALOG, findExamInCatalog } from '../practice/practice-exam-catalog';
import {
  estimateToeflItpResult,
  TOEFL_ITP_LEVEL_BANDS,
} from '../mocks/estimate-toefl-itp-result';
import { estimateB2FirstResult, LEVEL_BANDS } from '../mocks/estimate-mock-level';
import { TOEFL_ITP_TOPICS } from './toefl-itp-topics';
import type { ExamDefinition } from './exam-definition';

/**
 * Single registry of supported exams. Adding an exam = adding one entry here
 * (plus its practice catalog entry). B2_FIRST is the only one registered
 * today; behaviour of existing code paths does not depend on this yet.
 */

function practiceEntry(code: string) {
  const entry = findExamInCatalog(PRACTICE_EXAM_CATALOG, code);
  if (!entry) throw new Error(`Exam "${code}" has no practice catalog entry`);
  return entry;
}

const EXAMS: readonly ExamDefinition[] = Object.freeze([
  {
    code: TargetExam.B2_FIRST,
    label: 'B2 First (FCE)',
    family: 'cambridge',
    contentLabel: 'Cambridge B2 First',
    prompt: {
      name: 'Cambridge B2 First (FCE)',
      shortName: 'Cambridge B2 First',
      board: 'Cambridge',
      brand: 'Cambridge',
      englishVariant: 'British',
      exerciseScope: 'Reading and Use of English',
      vocabularyFocus: 'genuinely useful B2-level vocabulary or collocations',
      usageStandard: 'a natural B2-level collocation',
    },
    scoring: { scaleLabel: 'Cambridge English Scale', min: 100, max: 190, estimate: estimateB2FirstResult, levelBands: LEVEL_BANDS },
    topics: EXAM_TOPICS,
    capabilities: {
      generation: true,
      llmGraded: true,
      listening: true,
      speaking: true,
      knowledgeBase: true,
    },
    listening: {
      paperCode: 'PAPER_3',
      partOrder: ['LISTENING_PART_1', 'LISTENING_PART_2', 'LISTENING_PART_3', 'LISTENING_PART_4'],
      providers: ['youtube'],
      maxItemsPerPart: 20,
    },
    practice: practiceEntry(TargetExam.B2_FIRST),
  },
  {
    code: TargetExam.TOEFL_ITP,
    label: 'TOEFL ITP (Level 1)',
    family: 'toefl',
    contentLabel: 'TOEFL ITP',
    prompt: {
      name: 'TOEFL ITP',
      shortName: 'TOEFL ITP',
      board: 'ETS',
      brand: 'TOEFL',
      englishVariant: 'American',
      exerciseScope: 'Structure and Written Expression',
      vocabularyFocus:
        'genuinely useful academic vocabulary or collocations of the kind TOEFL ITP passages and lectures use',
      usageStandard: 'a natural collocation appropriate to academic English',
    },
    // Approximation only (raw->scaled tables are not public); see the estimator.
    scoring: {
      scaleLabel: 'TOEFL ITP total score',
      min: 310,
      max: 677,
      estimate: estimateToeflItpResult,
      levelBands: TOEFL_ITP_LEVEL_BANDS,
    },
    topics: TOEFL_ITP_TOPICS,
    capabilities: {
      generation: true,
      llmGraded: false,
      listening: true,
      speaking: false,
      knowledgeBase: false,
    },
    listening: {
      paperCode: 'LISTENING_COMPREHENSION',
      partOrder: ['LISTENING_PART_A', 'LISTENING_PART_B', 'LISTENING_PART_C'],
      providers: ['kaltura', 'youtube'],
      maxItemsPerPart: 30,
    },
    practice: practiceEntry(TargetExam.TOEFL_ITP),
  },
]);

export const DEFAULT_EXAM_CODE: string = TargetExam.B2_FIRST;

export function listExams(): readonly ExamDefinition[] {
  return EXAMS;
}

export function findExam(code: string): ExamDefinition | undefined {
  return EXAMS.find((exam) => exam.code === code);
}

export function getExam(code: string): ExamDefinition {
  const exam = findExam(code);
  if (!exam) throw new Error(`Unknown exam code "${code}"`);
  return exam;
}

export function isRegisteredExam(code: string): boolean {
  return findExam(code) !== undefined;
}

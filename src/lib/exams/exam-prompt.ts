import type { ExamDefinition } from './exam-definition';

/**
 * Placeholder values for prompt files that are shared across exams
 * ({{examName}}, {{examShortName}}, {{examBoard}}, {{englishVariant}},
 * {{exerciseScope}}). Pass only the keys a template actually uses —
 * renderPromptTemplate rejects unused values.
 */
export type ExamPromptKey =
  | 'examName'
  | 'examShortName'
  | 'examBoard'
  | 'examBrand'
  | 'englishVariant'
  | 'exerciseScope'
  | 'vocabularyFocus'
  | 'usageStandard';

export function examPromptValues<K extends ExamPromptKey>(
  exam: ExamDefinition,
  keys: readonly K[],
): Record<K, string> {
  const all: Record<ExamPromptKey, string> = {
    examName: exam.prompt.name,
    examShortName: exam.prompt.shortName,
    examBoard: exam.prompt.board,
    examBrand: exam.prompt.brand,
    englishVariant: exam.prompt.englishVariant,
    exerciseScope: exam.prompt.exerciseScope,
    vocabularyFocus: exam.prompt.vocabularyFocus,
    usageStandard: exam.prompt.usageStandard,
  };
  const out = {} as Record<K, string>;
  for (const key of keys) out[key] = all[key];
  return out;
}

export const EXERCISE_SYSTEM_PROMPT_KEYS = [
  'examName',
  'examShortName',
  'examBoard',
  'englishVariant',
  'exerciseScope',
] as const;

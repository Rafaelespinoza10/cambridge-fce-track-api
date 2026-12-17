import type { ExamDefinition } from './exam-definition';

/**
 * Client-facing projection of an ExamDefinition. Deliberately omits the
 * topic bank and internal catalog flags: clients only need to know what
 * exists and what they can do with it.
 */

export interface ExamSummary {
  code: string;
  label: string;
  family: string;
  scoring: ExamDefinition['scoring'];
  capabilities: ExamDefinition['capabilities'];
  papers: {
    code: string;
    label: string;
    parts: {
      code: string;
      label: string;
      taskTypes: { code: string; label: string }[];
      defaultItemCount: number | null;
      defaultDurationMinutes: number | null;
      generationSupported: boolean;
    }[];
  }[];
}

export function toExamSummary(exam: ExamDefinition): ExamSummary {
  return {
    code: exam.code,
    label: exam.label,
    family: exam.family,
    scoring: exam.scoring,
    capabilities: exam.capabilities,
    papers: exam.practice.papers.map((paper) => ({
      code: paper.code,
      label: paper.label,
      parts: paper.parts.map((part) => ({
        code: part.code,
        label: part.label,
        taskTypes: part.taskTypes.map((t) => ({ code: t.code, label: t.label })),
        defaultItemCount: part.defaultItemCount ?? null,
        defaultDurationMinutes: part.defaultDurationMinutes ?? null,
        generationSupported: part.generationSupported === true,
      })),
    })),
  };
}

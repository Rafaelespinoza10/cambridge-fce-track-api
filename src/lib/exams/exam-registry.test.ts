import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import { DEFAULT_EXAM_CODE, findExam, getExam, isRegisteredExam, listExams } from './exam-registry';

describe('exam registry', () => {
  it('registers B2 First as the default exam', () => {
    assert.equal(DEFAULT_EXAM_CODE, 'B2_FIRST');
    const exam = getExam('B2_FIRST');
    assert.equal(exam.family, 'cambridge');
    assert.equal(exam.contentLabel, 'Cambridge B2 First');
    assert.equal(exam.practice.code, 'B2_FIRST');
    assert.ok(exam.practice.papers.length > 0);
    assert.ok(exam.topics.length > 0);
  });

  it('has unique codes and every exam resolves its practice entry', () => {
    const codes = listExams().map((e) => e.code);
    assert.equal(new Set(codes).size, codes.length);
    for (const exam of listExams()) assert.equal(exam.practice.code, exam.code);
  });

  it('reports unknown exams without throwing from the predicates', () => {
    assert.equal(findExam('NOPE'), undefined);
    assert.equal(isRegisteredExam('NOPE'), false);
    assert.throws(() => getExam('NOPE'), /Unknown exam code/);
  });
});

describe('exam summary', () => {
  it('projects papers/parts without leaking the topic bank', async () => {
    const { toExamSummary } = await import('./exam-summary');
    const summary = toExamSummary(getExam('B2_FIRST'));
    assert.equal(summary.code, 'B2_FIRST');
    assert.ok(!('topics' in summary));
    const part = summary.papers[0]!.parts[0]!;
    assert.equal(part.generationSupported, true);
    assert.equal(typeof part.defaultItemCount, 'number');
    const writing = summary.papers.find((p) => p.code === 'PAPER_2')!.parts[0]!;
    assert.equal(writing.generationSupported, false);
    assert.equal(writing.defaultItemCount, null);
  });
});

describe('generatable parts by exam', () => {
  it('resolves by (examCode, taskType) and rejects unknown/prototype keys', async () => {
    const { findGeneratablePart } = await import('../practice/generate-practice-exercise-core');
    assert.equal(findGeneratablePart('B2_FIRST', 'open_cloze')?.partCode, 'UOE_PART_2');
    assert.equal(findGeneratablePart('OTHER_EXAM', 'open_cloze'), undefined);
    assert.equal(findGeneratablePart('B2_FIRST', 'nope'), undefined);
    assert.equal(findGeneratablePart('B2_FIRST', 'constructor'), undefined);
    assert.equal(findGeneratablePart('__proto__', 'open_cloze'), undefined);
  });
});

describe('exam scoring strategy', () => {
  it('B2 First exposes the Cambridge estimate; unregistered exams expose none', () => {
    const estimate = getExam('B2_FIRST').scoring.estimate;
    assert.ok(estimate);
    assert.deepEqual(estimate(60), { estimatedScore: 160, estimatedLevel: 'B2' });
    assert.equal(findExam('TOEFL')?.scoring.estimate, undefined);
  });
});

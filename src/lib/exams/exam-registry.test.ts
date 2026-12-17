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
    assert.deepEqual(getExam('TOEFL_ITP').scoring.estimate?.(100), {
      estimatedScore: 677,
      estimatedLevel: 'C1',
    });
  });
});

describe('TOEFL ITP registration', () => {
  it('registers the three official sections', () => {
    const exam = getExam('TOEFL_ITP');
    assert.equal(exam.family, 'toefl');
    assert.equal(exam.scoring.min, 310);
    assert.equal(exam.scoring.max, 677);
    assert.equal(exam.capabilities.generation, true);
    assert.equal(exam.capabilities.speaking, false);
    assert.deepEqual(
      exam.practice.papers.map((p) => p.code),
      ['LISTENING_COMPREHENSION', 'STRUCTURE_WRITTEN_EXPRESSION', 'READING_COMPREHENSION'],
    );
    const codes = exam.practice.papers.flatMap((p) => p.parts.map((x) => x.code));
    assert.equal(new Set(codes).size, codes.length);
  });

  it('has a mock catalog entry whose section maxes sum to the 140 official items', async () => {
    const { getMockExamCatalog } = await import('../mocks/mock-exam-catalog');
    const catalog = getMockExamCatalog('TOEFL_ITP' as never);
    const total = catalog.sections.reduce((sum, s) => sum + (s.defaultMaxScore ?? 0), 0);
    assert.equal(total, 140);
    assert.equal(catalog.scoreScale, 'TOEFL_ITP_310_TO_677');
  });
});

describe('TOEFL ITP Structure generation wiring', () => {
  it('maps both Structure task types to catalog-supported, option-based, stimulus-free parts', async () => {
    const { findGeneratablePart } = await import('../practice/generate-practice-exercise-core');
    const { isPracticeGenerationSupported, isPracticeTaskType } = await import(
      '../practice/practice-exam-catalog'
    );
    for (const taskType of ['incomplete_sentence', 'error_identification', 'reading_passage_mcq']) {
      const part = findGeneratablePart('TOEFL_ITP', taskType);
      assert.ok(part, taskType);
      assert.equal(part.hasOptions, true);
      assert.equal(part.requiresStimulus, taskType === 'reading_passage_mcq');
      assert.ok(part.taskTypeInstructions.length > 100);
      assert.ok(isPracticeTaskType(part.examCode, part.paperCode, part.partCode, taskType));
      assert.ok(isPracticeGenerationSupported(part.examCode, part.paperCode, part.partCode));
    }
    assert.equal(findGeneratablePart('B2_FIRST', 'incomplete_sentence'), undefined);
    assert.equal(findGeneratablePart('TOEFL_ITP', 'open_cloze'), undefined);
  });
});

describe('splitIntoChunks', () => {
  it('splits into the fewest near-equal chunks and leaves small or unset cases whole', async () => {
    const { splitIntoChunks } = await import('../practice/generate-practice-exercise-core');
    assert.deepEqual(splitIntoChunks(10, 5), [5, 5]);
    assert.deepEqual(splitIntoChunks(13, 5), [5, 4, 4]);
    assert.deepEqual(splitIntoChunks(15, 5), [5, 5, 5]);
    assert.deepEqual(splitIntoChunks(4, 5), [4]);
    assert.deepEqual(splitIntoChunks(8, undefined), [8]);
  });
});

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

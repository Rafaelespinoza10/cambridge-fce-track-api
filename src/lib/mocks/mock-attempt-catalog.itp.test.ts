import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import {
  MOCK_ATTEMPT_SCOPES,
  MOCK_ATTEMPT_SECTION_CATALOG,
  TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG,
  findMockAttemptSectionCatalogEntry,
  getMockAttemptSectionCatalogForScope,
  getMockAttemptScopesForExam,
  hasMockAttemptCatalog,
  isMockAttemptScope,
} from './mock-attempt-catalog';
import { getMockExamCatalog } from './mock-exam-catalog';
import { findGeneratablePart } from '../practice/generate-practice-exercise-core';
import { isPracticePartCode } from '../practice/practice-exam-catalog';
import {
  computeCoveredOverallPercentage,
  getPaperGroupsForExam,
} from './mock-attempt-paper-scores';
import { ExamType } from '@models/enums';

describe('TOEFL ITP timed mock catalog', () => {
  it('follows the real exam order and ETS section totals for the generated sections', () => {
    const codes = TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.map((e) => e.sectionCode);
    assert.deepEqual(codes.slice(0, 3), [
      'itp-listening-part-a',
      'itp-listening-part-b',
      'itp-listening-part-c',
    ]);
    const structure = TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.filter(
      (e) => e.scoreGroup === 'useOfEnglish',
    );
    assert.equal(structure.reduce((n, e) => n + (e.itemCount ?? 0), 0), 40);
    assert.equal(structure.reduce((n, e) => n + e.defaultDurationMinutes, 0), 25);
    const reading = TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.filter((e) => e.scoreGroup === 'reading');
    assert.equal(reading.reduce((n, e) => n + (e.itemCount ?? 0), 0), 48);
    assert.equal(reading.reduce((n, e) => n + e.defaultDurationMinutes, 0), 55);
  });

  it('only references real catalog parts, generatable task types and ITP reporting codes', () => {
    const reportingCodes = new Set(getMockExamCatalog(ExamType.TOEFL_ITP).sections.map((s) => s.code));
    for (const entry of TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG) {
      assert.equal(entry.examCode, 'TOEFL_ITP');
      assert.ok(isPracticePartCode(entry.examCode, entry.paperCode, entry.partCode), entry.sectionCode);
      assert.ok(reportingCodes.has(entry.reportingSectionCode ?? ''), entry.sectionCode);
      if (entry.taskType !== undefined) {
        assert.ok(findGeneratablePart('TOEFL_ITP', entry.taskType), entry.taskType);
      }
    }
  });

  it('keeps section codes unique across exams so lookups need no exam', () => {
    const all = [...MOCK_ATTEMPT_SECTION_CATALOG, ...TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG];
    assert.equal(new Set(all.map((e) => e.sectionCode)).size, all.length);
    assert.equal(findMockAttemptSectionCatalogEntry('itp-structure')?.examCode, 'TOEFL_ITP');
    assert.equal(findMockAttemptSectionCatalogEntry('uoe-part-1')?.examCode, 'B2_FIRST');
  });

  it('scopes per exam; B2 First scopes and catalog are unchanged', () => {
    assert.deepEqual(getMockAttemptScopesForExam('B2_FIRST'), MOCK_ATTEMPT_SCOPES);
    assert.equal(isMockAttemptScope('structure'), false);
    assert.equal(isMockAttemptScope('writing', 'TOEFL_ITP'), false);
    assert.equal(isMockAttemptScope('structure', 'TOEFL_ITP'), true);
    assert.equal(getMockAttemptSectionCatalogForScope('full'), MOCK_ATTEMPT_SECTION_CATALOG);
    assert.equal(getMockAttemptSectionCatalogForScope('structure', 'TOEFL_ITP').length, 3);
    assert.equal(hasMockAttemptCatalog('IELTS'), false);
  });

  it('averages ITP over its three groups only', () => {
    assert.deepEqual(getPaperGroupsForExam('TOEFL_ITP'), ['listening', 'useOfEnglish', 'reading']);
    const score = (percentage: number | null) => ({ rawScore: 0, maxScore: 0, percentage });
    const scores = {
      listening: score(60),
      useOfEnglish: score(80),
      reading: score(70),
      writing: score(null),
    };
    assert.equal(computeCoveredOverallPercentage(scores, getPaperGroupsForExam('TOEFL_ITP')), 70);
  });
});

describe('TOEFL ITP Listening timers', () => {
  it('cover the longest curated part with room to answer the last question', () => {
    const listening = TOEFL_ITP_MOCK_ATTEMPT_SECTION_CATALOG.filter((e) => e.scoreGroup === 'listening');
    assert.deepEqual(
      listening.map((e) => e.defaultDurationMinutes),
      [16, 7, 13],
    );
    // Longest curated parts so far (seconds): A 891, B 379, C 701.
    const longest = [891, 379, 701];
    listening.forEach((e, i) => assert.ok(e.defaultDurationMinutes * 60 - longest[i]! >= 30));
  });
});

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import SYSTEM_PROMPT from '../../prompts/practice/generate-exercise.system.md';
import USER_PROMPT from '../../prompts/practice/generate-exercise.user.md';
import { renderPromptTemplate } from '../llm/prompt-template';
import { getExam } from './exam-registry';
import { EXERCISE_SYSTEM_PROMPT_KEYS, examPromptValues } from './exam-prompt';

describe('exam-agnostic practice prompts (B2 First stays identical)', () => {
  const exam = getExam('B2_FIRST');

  it('renders the original B2 First system prompt wording', () => {
    const out = renderPromptTemplate(SYSTEM_PROMPT, examPromptValues(exam, EXERCISE_SYSTEM_PROMPT_KEYS));
    assert.ok(
      out.startsWith(
        'You generate a single Cambridge B2 First (FCE) Reading and Use of English practice exercise',
      ),
    );
    assert.ok(out.includes('neutral British English'));
    assert.ok(out.includes('real Cambridge B2 First Reading and Use of English papers'));
    assert.ok(out.includes('past Cambridge exam paper'));
    assert.ok(out.includes('genuine Cambridge formats'));
    assert.ok(out.includes('the real Cambridge format for this part'));
    assert.ok(!out.includes('{{'));
  });

  it('renders the user prompt header with the exam name', () => {
    const out = renderPromptTemplate(USER_PROMPT, {
      ...examPromptValues(exam, ['examName']),
      partLabel: 'P',
      itemCount: '8',
      targetLevel: 'B2',
      topicHint: 't',
      taskTypeInstructions: 'x',
      groundingContext: 'g',
    });
    assert.ok(out.startsWith('Generate a new Cambridge B2 First (FCE) practice exercise for:'));
  });
});

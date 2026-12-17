import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import { FlashcardDraftGenerator } from './flashcard-draft-generator';
import type { PracticeErrorDraftContext } from './flashcard-draft-generator';
import {
  GenerateFlashcardDraftService,
  GenerateFlashcardDraftError,
} from './generate-flashcard-draft.service';
import type { LLMChatMessage } from '../llm/llm.types';
import { FlashcardType } from '@models/enums';

const draft = {
  front: 'consequently',
  back: 'as a result',
  translation: 'en consecuencia',
  example: 'It rained; consequently, the match was cancelled.',
  personalExample: null,
  notes: null,
  type: FlashcardType.VOCABULARY,
  cefrLevel: 'B2',
  tags: ['linking'],
  sourceName: null,
  sourceUrl: null,
};

function capture() {
  const seen: { messages: LLMChatMessage[] } = { messages: [] };
  const llm = {
    completeStructured: async (messages: LLMChatMessage[]) => {
      seen.messages = messages;
      return draft;
    },
  };
  return { seen, llm };
}

const practiceContext = (examCode: string): PracticeErrorDraftContext =>
  ({
    examCode,
    paperCode: 'STRUCTURE_WRITTEN_EXPRESSION',
    partCode: 'STRUCTURE',
    taskType: 'incomplete_sentence',
    targetLevel: null,
    prompt: 'The ocean ______ faster than expected.',
    stimulus: null,
    options: 'A) are rising B) is rising',
    userAnswer: 'A',
    correctAnswer: 'B',
    explanation: null,
    skillTags: ['agreement'],
  }) as PracticeErrorDraftContext;

describe('flashcard drafts — exam wording (additive)', () => {
  it('term drafts: Cambridge by default, TOEFL ITP when asked', async () => {
    const { seen, llm } = capture();
    const generator = new FlashcardDraftGenerator({ llm } as never);
    await generator
      .generateFromTerm('consequently', FlashcardType.VOCABULARY)
      .catch(() => undefined);
    assert.match(seen.messages[0]!.content, /Cambridge B2 First \(FCE\) exam/);
    await generator
      .generateFromTerm('consequently', FlashcardType.VOCABULARY, 'TOEFL_ITP')
      .catch(() => undefined);
    assert.match(seen.messages[0]!.content, /preparing for the TOEFL ITP exam/);
    assert.match(seen.messages[0]!.content, /official TOEFL wordlist/);
    assert.doesNotMatch(seen.messages[0]!.content, /Cambridge|\{\{/);
  });

  it('practice-error drafts follow the exercise exam', async () => {
    const { seen, llm } = capture();
    const generator = new FlashcardDraftGenerator({ llm } as never);
    await generator.generateFromPracticeError(practiceContext('TOEFL_ITP')).catch(() => undefined);
    const text = seen.messages.map((m) => m.content).join('\n');
    assert.match(text, /TOEFL practice mistake/);
    assert.doesNotMatch(text, /Cambridge|\{\{/);
    await generator.generateFromPracticeError(practiceContext('B2_FIRST')).catch(() => undefined);
    assert.match(seen.messages[1]!.content, /Cambridge practice mistake/);
  });

  it('the term service rejects an unknown examCode before calling the model', async () => {
    let calls = 0;
    const service = new GenerateFlashcardDraftService({
      llm: {
        completeStructured: async () => {
          calls += 1;
          return draft;
        },
      },
    } as never);
    await assert.rejects(
      () => service.execute({ term: 'x', type: FlashcardType.VOCABULARY, examCode: 'NOPE' }),
      GenerateFlashcardDraftError,
    );
    assert.equal(calls, 0);
  });
});

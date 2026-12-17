import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { DataSource } from 'typeorm';

import {
  GenerateDailySessionService,
  GenerateDailySessionError,
} from './generate-daily-session.service';
import type { DailySessionsRepositoryPort } from './generate-daily-session.service';
import type { LLMChatMessage } from '../llm/llm.types';
import type { CreateSessionData } from '@repositories/daily-session/daily-sessions.repository';
import type { DailySession } from '../../models/DailySession';
import type { User } from '../../models/User';
import type { DailySessionSafeWithItems } from '../../interfaces/daily-session/daily-session.interface';
import { TOEFL_ITP_TOPICS } from '@lib/exams/toefl-itp-topics';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const AT = new Date('2026-08-21T10:00:00.000Z');

const generated = () => ({
  readingTitle: 'Tides',
  readingInstructions: 'Read the passage and answer the questions.',
  readingPassage: 'Tides are caused by the gravitational pull of the moon...',
  items: Array.from({ length: 5 }, (_, i) => ({
    position: i + 1,
    prompt: `Question ${i + 1}?`,
    options: ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id })),
    answerKey: { kind: 'single_choice', acceptedOptionIds: ['a'] },
    explanation: 'Stated in paragraph 1.',
    skillTags: ['detail'],
  })),
  sentenceTaskInstructions: 'Write one sentence using each target.',
  sentenceTargets: [
    { targetText: 'consequently', hint: 'adverb — as a result' },
    { targetText: 'phenomenon', hint: 'noun — an observable event' },
    { targetText: 'account for', hint: 'phrasal verb — explain' },
  ],
});

const SAFE = { session: { id: 'session-id' }, items: [] } as unknown as DailySessionSafeWithItems;

function harness() {
  const seen = {
    messages: [] as LLMChatMessage[],
    created: [] as CreateSessionData[],
    lookups: [] as (string | undefined)[],
    weakestCalls: 0,
    knowledgeCalls: 0,
  };
  const dailySessions = (): DailySessionsRepositoryPort => ({
    createSession: async (data) => {
      seen.created.push(data);
      return { id: 'session-id' } as DailySession;
    },
    createItems: async () => [],
    findSafeSessionForUser: async () => SAFE,
    findByUserAndSessionDate: async (_u, _d, examCode) => {
      seen.lookups.push(examCode);
      return null;
    },
  });
  const service = new GenerateDailySessionService(
    {
      transaction: async <T>(work: (m: never) => Promise<T>) => work({} as never),
    } as unknown as DataSource,
    {
      llm: {
        completeStructured: async (messages) => {
          seen.messages = messages;
          return generated();
        },
      },
      providerLabel: 'openai',
      modelLabel: null,
      users: () => ({
        findUserWithProfile: async () =>
          ({ id: USER_ID, profile: { timezone: 'UTC' } }) as unknown as User,
      }),
      dailySessions,
      searchKnowledge: {
        execute: async () => {
          seen.knowledgeCalls += 1;
          return [];
        },
      },
      resolveWeakestExamPart: async () => {
        seen.weakestCalls += 1;
        return null;
      },
    },
  );
  return { service, seen };
}

describe('GenerateDailySessionService — exam scoping (additive)', () => {
  it('B2 First (no examCode): same lookup scope, no examCode persisted, Cambridge prompts', async () => {
    const { service, seen } = harness();
    await service.execute(USER_ID, AT);
    assert.deepEqual(seen.lookups, ['B2_FIRST']);
    assert.ok(!('examCode' in seen.created[0]!));
    assert.equal(seen.weakestCalls, 1);
    assert.equal(seen.knowledgeCalls, 2);
    assert.match(seen.messages[0]!.content, /Cambridge B2 First \(FCE\) daily study session/);
    assert.match(seen.messages[0]!.content, /B2-level vocabulary or collocations/);
  });

  it('TOEFL ITP: ITP prompts and topics, no Cambridge grounding or B2 focus, examCode persisted', async () => {
    const { service, seen } = harness();
    await service.execute(USER_ID, AT, { examCode: 'TOEFL_ITP' });
    assert.deepEqual(seen.lookups, ['TOEFL_ITP']);
    assert.equal(seen.created[0]!.examCode, 'TOEFL_ITP');
    assert.ok(TOEFL_ITP_TOPICS.includes(seen.created[0]!.topic));
    assert.equal(seen.weakestCalls, 0);
    assert.equal(seen.knowledgeCalls, 0);
    const system = seen.messages[0]!.content;
    const user = seen.messages[1]!.content;
    assert.match(system, /TOEFL ITP daily study session/);
    assert.match(system, /American English/);
    assert.match(system, /academic vocabulary/);
    assert.doesNotMatch(system + user, /Cambridge|B2 First|\{\{/);
  });

  it('rejects unknown exams and exams without generation support', async () => {
    for (const examCode of ['NOPE', 'C1_ADVANCED']) {
      const { service } = harness();
      await assert.rejects(
        () => service.execute(USER_ID, AT, { examCode }),
        GenerateDailySessionError,
      );
    }
  });
});

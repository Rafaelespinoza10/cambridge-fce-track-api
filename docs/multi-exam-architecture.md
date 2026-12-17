# Multi-exam architecture plan

Goal: make this API exam-agnostic ("any paper") and ship **TOEFL ITP** as the
first non-Cambridge exam, through small, independently mergeable PRs. Every PR
must leave Cambridge B2 First behaviour byte-for-byte unchanged.

## Principles

1. **Exam = data, not code branches.** One `ExamDefinition` per exam in a
   registry (`src/lib/exams/`). Services ask the registry; they never compare
   against `'B2_FIRST'`.
2. **Strings, not Postgres enums, for new dimensions.** Practice already uses
   plain-string `examCode/paperCode/partCode/taskType`. The two legacy enums
   (`target_exam_enum`, `exam_type_enum`) only get a value added (one tiny
   migration) — no table redesign.
3. **Strategy per exam for the exam-specific bits**: score estimation,
   prompt context, grading kind (objective vs rubric/LLM).
4. **Additive and backward compatible.** Default `examCode` stays `B2_FIRST`
   wherever clients don't send one.

## ExamDefinition (target shape)

```
code            'B2_FIRST' | 'TOEFL_ITP' | ...
label           'B2 First (FCE)'
family          'cambridge' | 'toefl' | ...
contentLabel    'Cambridge B2 First'   // injected in LLM prompts
scoring         { scale, min, max, estimate(percentage) -> {score, level?} }
topics          readonly string[] | key into topic banks
papers/parts    the practice catalog (already exists per exam)
capabilities    { generation, llmGraded, listening, speaking, knowledgeBase }
```

## TOEFL ITP facts (Level 1, verified against ets.org on 2026-12-16)

| Section                                                                                   | Items | Time   | Section score |
| ----------------------------------------------------------------------------------------- | ----- | ------ | ------------- |
| Listening Comprehension (Parts A, B, C: short conversations, longer conversations, talks) | 50    | 35 min | 31-68         |
| Structure and Written Expression (complete the sentence + identify the error)             | 40    | 25 min | 31-68         |
| Reading Comprehension                                                                     | 50    | 55 min | 31-67         |

Total: 140 items, 115 min, scaled total 310-677. Every item is multiple choice
with 4 options. Source: <https://www.ets.org/toefl/itp/test-content.html> and
the ETS test-taker handbook. A separate Speaking test exists only for the
digital Level 1/2 and is out of scope.

**Not verified by ETS pages (treat as defaults, confirm with the official
practice-test volumes before hard-coding):** the per-part item split inside
Listening (commonly 30/8/12) and inside Structure (commonly 15 complete-the-
sentence + 25 error identification). Level 2 is a different, shorter format
(20-50 section scores) and is NOT what this plan targets.

All objective, so no rubric/LLM grading. Content is AI-generated practice,
not official ETS material (state this in API metadata/UI).

## Status (updated 2026-12-16)

| #   | PR                                                              | State       |
| --- | --------------------------------------------------------------- | ----------- |
| 0   | Plan                                                            | merged #108 |
| 1   | `ExamDefinition` + registry                                     | merged #109 |
| 2   | `GET /practice/exams`                                           | merged #110 |
| 3   | Exam-agnostic practice prompts                                  | merged #111 |
| 4   | Generatable parts by `(examCode, taskType)`                     | merged #112 |
| 5   | Scoring strategy (`scoring.estimate`)                           | merged #113 |
| 6   | TOEFL ITP registered (enum migration, catalogs)                 | merged #114 |
| 7   | ITP Structure + Written Expression generation                   | merged #115 |
| 8   | ITP Reading Comprehension generation                            | merged #116 |
| 9   | ITP score/CEFR estimate (labeled approximation)                 | merged #117 |
| —   | Fix pre-existing failing listening test (#106 fixture)          | merged #119 |
| 10a | Multi-exam curated Listening (per-question audio, `?examCode=`) | merged #120 |
| 10b | ITP Listening fixture from ETS's public Level 1 sample          | merged #121 |
| 11  | Full-length timed ITP mocks                                     | merged #122 |
| 12  | Exam-scoped progress (part metrics, mock trend)                 | merged #123 |
| 13  | Exam-scoped daily sessions                                      | merged #124 |
| 14  | Exam-aware flashcard AI drafts                                  | merged #125 |

### B2 First stays intact

Every change is additive. Where a new `examCode` parameter exists, omitting it
behaves exactly as before (B2 First). B2 prompt files render byte-identical to
their pre-refactor text (checked against git), B2 imports/inserts send the same
payloads (tested), and new DB columns are nullable with NULL = B2 First.

### Migrations to run on deploy (none has been run anywhere)

1. `1788300000000-AddToeflItpExam` — `TOEFL_ITP` enum value (irreversible).
2. `1788400000000-AddListeningAudioClips` — nullable audio/attribution columns.
3. `1788500000000-AddDailySessionExamCode` — nullable `exam_code` + per-exam daily index.

Then import the ITP Listening fixture:
`npx ts-node -r ./scripts/md-require-hook.js scripts/import-listening-sources.ts scripts/fixtures/listening-tests/toefl-itp/ets-level1-sample.json`
(regenerate it any time with `npx ts-node scripts/fetch-toefl-itp-ets-listening.ts`).

### Using TOEFL ITP

Clients send `examCode: TOEFL_ITP` (body) or `?examCode=TOEFL_ITP` (query):

- `GET /practice/exams` — discover papers/parts and what is generatable.
- `POST /practice/exercises` — `STRUCTURE` / `incomplete_sentence`,
  `WRITTEN_EXPRESSION` / `error_identification`, `READING_PASSAGES` / `reading_passage_mcq`.
- `GET /listening/tests?examCode=TOEFL_ITP` — curated ETS sample (Parts A-C,
  10 questions). Each item carries an `audio` clip (Kaltura entry played through
  ETS's own embed player: `https://cdnapisec.kaltura.com/p/{partnerId}/sp/{partnerId}00/embedIframeJs/uiconf_id/{uiconfId}/partner_id/{partnerId}?iframeembed=true&entry_id={externalId}`).
- `POST /mocks/attempts` `{ examType: 'TOEFL_ITP', scope?: full|listening|structure|reading }`.
- `GET /metrics/exam-parts?examCode=…`, `GET /metrics/mock-score-trend?examCode=…`.
- `POST /daily-session` `{ examCode }`, `GET /daily-session?examCode=…`.
- `POST /flashcards/ai/draft` `{ examCode }`.

### Generation latency (TOEFL ITP)

Every generation runs inside API Gateway's ~29 s limit. Measured with the deployed
model, ITP parts use `reasoning: none` (with `low` the model spent 0-1600 hidden
tokens per call, giving erratic latency and truncated JSON) and Structure / Written
Expression are generated in parallel chunks of at most 5 items (~11-13 s whatever
the total). A Reading passage must be one call, so it carries 4 questions (~17-18 s):
standalone practice = 1 passage x 4, timed mock = 12 passages x 4 = 48 items in 55 min.
B2 First generation is unchanged (one call, `low`, 2500 tokens).

### Remaining work / known limits

- **ITP Listening volume**: only ETS's free public sample (10 questions) is
  curated. ETS's Practice Tests books forbid reproduction/storage, so more
  official material needs a licence; alternatively a TTS-generated option.
  Timed ITP mocks therefore have a short Listening section.
- `/metrics` overview and the weakest-part focus remain exam-agnostic / B2-based.
- One active timed mock per user across exams (a different-exam start is refused).
- Confirm the ITP per-part item split (Listening 30/8/12, Structure 15/25) and
  which CEFR cut-score set ETS considers current, from the official practice
  test volumes.

## Out of scope / risks

- Official ETS ITP content is licensed; this app generates original practice.
- Score conversion tables for ITP are only approximated from public info.
- The Cambridge Knowledge Base (RAG over Cambridge PDFs) stays Cambridge-only
  (`capabilities.knowledgeBase = false` for other exams).
- Mistake Bank task-type classifiers are Cambridge-specific; TOEFL ITP gets its
  own classifiers in PR 11 or later.

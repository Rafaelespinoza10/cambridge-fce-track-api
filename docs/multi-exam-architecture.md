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

| Section | Items | Time | Section score |
|---|---|---|---|
| Listening Comprehension (Parts A, B, C: short conversations, longer conversations, talks) | 50 | 35 min | 31-68 |
| Structure and Written Expression (complete the sentence + identify the error) | 40 | 25 min | 31-68 |
| Reading Comprehension | 50 | 55 min | 31-67 |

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

| # | PR | State |
|---|----|-------|
| 0 | Plan | merged #108 |
| 1 | `ExamDefinition` + registry | merged #109 |
| 2 | `GET /practice/exams` | merged #110 |
| 3 | Exam-agnostic practice prompts | merged #111 |
| 4 | Generatable parts by `(examCode, taskType)` | merged #112 |
| 5 | Scoring strategy (`scoring.estimate`) | merged #113 |
| 6 | TOEFL ITP registered (enum migration, catalogs) | merged #114 |
| 7 | ITP Structure + Written Expression generation | merged #115 |
| 8 | ITP Reading Comprehension generation | merged #116 |
| 9 | ITP score/CEFR estimate (labeled approximation) | merged #117 |

### Using TOEFL ITP today

Run migration `1788300000000-AddToeflItpExam` first. Then `POST /practice/exercises`
with `examCode: TOEFL_ITP` and one of:

- `STRUCTURE_WRITTEN_EXPRESSION` / `STRUCTURE` / `incomplete_sentence`
- `STRUCTURE_WRITTEN_EXPRESSION` / `WRITTEN_EXPRESSION` / `error_identification`
- `READING_COMPREHENSION` / `READING_PASSAGES` / `reading_passage_mcq`

Attempts, grading (deterministic single choice), the Mistake Bank (unknown
task types fall back to item-keyed concepts) and `GET /practice/exams` work
unchanged. `GET /practice/exams` tells a client which parts are generatable.

### Remaining work (not started)

- **ITP Listening** (needs audio: curated sources and/or TTS; infra decision).
- **Timed full ITP mock attempts**: `StartMockAttempt`/mock-attempt catalog and
  paper groups are still B2-only; the estimator (PR 9) is ready for them.
- **Exam-scoped progress, daily session, flashcard/mistake/writing prompts**:
  progress repo, daily-session and flashcard prompts still assume B2 First.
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

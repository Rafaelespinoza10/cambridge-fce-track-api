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

## TOEFL ITP facts to encode (verify against ETS before shipping content)

| Section | Items | Time |
|---|---|---|
| Listening Comprehension (parts A/B/C) | 50 | ~35 min |
| Structure & Written Expression (Structure 15, Written Expression 25) | 40 | 25 min |
| Reading Comprehension | 50 | 55 min |

Total scaled score 310–677 (sections 31–68). All objective, no Speaking or
Writing → no rubric grading needed. Content is AI-generated practice, not
official ETS material (state this in the API metadata/UI).

## PR roadmap (each ≤ ~400 changed lines, merges into `develop`)

| # | PR | Behaviour change |
|---|----|---|
| 0 | This plan | none |
| 1 | `ExamDefinition` + registry (B2 First registered, adapter over existing practice catalog) + tests | none (no consumers yet) |
| 2 | `GET /exams` — list registered exams/papers/parts/capabilities (clients discover exams) | additive endpoint |
| 3 | Prompt context injection: replace hardcoded "Cambridge B2 First" strings in practice/daily-session/writing prompts with `exam.contentLabel` and per-exam topics | none for B2 First |
| 4 | Generation registry keyed by `(examCode, taskType)` instead of `taskType` only (`GENERATABLE_PARTS`) | none |
| 5 | Scoring strategy: move `estimate-mock-level` behind `exam.scoring`; remove `ExamType.B2_FIRST` guards in mocks/progress repos and `get-mock-attempt-result` | none |
| 6 | Migration: add `TOEFL_ITP` to `target_exam_enum` and `exam_type_enum`; register `ExamDefinition` for it with catalog (Structure / Reading / Listening parts) — not yet generatable | additive |
| 7 | TOEFL ITP prompts + generation: Structure (complete-the-sentence, error identification) | additive |
| 8 | TOEFL ITP Reading generation (passage + MCQ) | additive |
| 9 | TOEFL ITP scaled-score estimation (310–677) as a clearly labeled approximation + mock catalog entry | additive |
| 10 | TOEFL ITP Listening (curated sources and/or TTS) | additive, may need infra |
| 11 | Exam-scoped progress/daily-session/mistake-bank (examCode filter on queries) | additive |

PRs 1–5 are the refactor that makes "any paper" possible; 6+ are TOEFL ITP.

## Out of scope / risks

- Official ETS ITP content is licensed; this app generates original practice.
- Score conversion tables for ITP are only approximated from public info.
- The Cambridge Knowledge Base (RAG over Cambridge PDFs) stays Cambridge-only
  (`capabilities.knowledgeBase = false` for other exams).
- Mistake Bank task-type classifiers are Cambridge-specific; TOEFL ITP gets its
  own classifiers in PR 11 or later.

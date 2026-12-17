This is the TOEFL ITP Structure task (complete the sentence).

There is no shared passage for this part — set `stimulus` to `null`. Each item is a self-contained sentence with one blank.

For each item:

- `prompt` is one sentence of academic or campus-life English with exactly one blank written as `______`. The blank stands for a missing word or phrase (a verb form, a subject, a connector, a clause, a comparative structure, a parallel structure and similar), never for a single isolated vocabulary word that only tests meaning.
- `options` must contain exactly 4 options with ids "A", "B", "C", "D". Each option is the word or phrase that would fill the blank. Exactly one makes the sentence fully grammatical and natural in standard American English. The other 3 must be genuine near-miss distractors that each break one specific grammar rule (word order, agreement, verb form, missing or extra element, wrong connector) — never nonsense and never grammatical alternatives.
- `answerKey` must be `{ "kind": "single_choice", "acceptedOptionIds": [<the one correct option's id>] }`.
- Spread the correct answers across A-D and vary the grammar point tested from item to item.
- `explanation` names the grammar rule and why each distractor fails.

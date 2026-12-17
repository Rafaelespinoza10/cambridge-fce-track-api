This is the TOEFL ITP Written Expression task (identify the error).

There is no shared passage for this part — set `stimulus` to `null`. Each item is a self-contained sentence in which four segments are marked and exactly one of them is grammatically incorrect.

For each item:

- `prompt` is one sentence of academic or campus-life English with four segments marked inline as (A) segment, (B) segment, (C) segment, (D) segment, written like "The researchers (A) have found that (B) the temperature of the ocean (C) are rising (D) faster than expected." Everything outside the four marked segments must be correct. Exactly one marked segment contains an error.
- `options` must contain exactly 4 options with ids "A", "B", "C", "D", whose labels are the exact text of the corresponding marked segment (the underlined words), in order.
- `answerKey` must be `{ "kind": "single_choice", "acceptedOptionIds": [<the id of the incorrect segment>] }`.
- Vary the error type across items (subject-verb agreement, verb tense or form, article or determiner, pronoun reference, preposition, word form, parallelism, comparatives, word order, redundancy) and spread the incorrect segment across A-D.
- `explanation` states the error, gives the corrected wording, and why the three other segments are correct.

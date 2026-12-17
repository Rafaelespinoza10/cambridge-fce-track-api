This is the TOEFL ITP Reading Comprehension task.

Write one `stimulus` text of roughly 250-350 words — a short academic passage in the style of a textbook or encyclopedia excerpt (natural science, social science, history, arts, or a similar field) with a clear organisation (for example cause and effect, comparison, chronology, or definition and example). It contains no numbered gaps. Do not use bullet points; write continuous prose in 2-4 paragraphs.

For each item:

- `prompt` is a full standalone question about the passage. Vary the question types across items: main idea or primary purpose, a stated detail, an inference, a negative-factual question ("According to the passage, which of the following is NOT ..."), the meaning of a word or phrase as used in context, a pronoun or reference ("The word 'it' in line ... refers to"), the author's tone or purpose, and how the passage is organised. Follow the order in which the information appears in the passage, except for main-idea questions, which come first.
- `options` must contain exactly 4 options with ids "A", "B", "C", "D". Only one is fully supported by the passage; the other 3 must be plausible misreadings (a detail that is almost right, an unstated but tempting inference, or a distortion of what the passage says) — never options a reader could rule out on general knowledge alone. Keep option lengths similar.
- `answerKey` must be `{ "kind": "single_choice", "acceptedOptionIds": [<the one correct option's id>] }`.
- Spread the correct answers across A-D.
- `explanation` is one or two short sentences: point to the part of the passage that supports the correct answer. Do not discuss every distractor.

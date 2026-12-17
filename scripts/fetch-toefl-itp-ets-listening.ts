/**
 * Builds the curated TOEFL ITP Listening fixture from ETS's own free, public
 * Level 1 sample-questions page — the ITP equivalent of the hand-curated B2
 * First fixtures in scripts/fixtures/listening-tests/.
 *
 * What it takes from ETS, and how:
 *  - questions/options/answer key: parsed from the page HTML (each question
 *    block carries `data-answer`, options carry `data-value` A-D), the spoken
 *    question from the last "(Narrator)" line of that track's transcript;
 *  - audio: NOT downloaded. Each track is referenced by its ETS-hosted Kaltura
 *    entry id, played through ETS's own embed player (partner/ui-conf ids are
 *    read from the page), and its duration is read from Kaltura's public API
 *    with the same anonymous widget session the embedded player uses.
 *
 * Nothing is generated or invented: the script fails loudly if the page
 * structure changes instead of guessing.
 *
 * Usage:
 *   npx ts-node scripts/fetch-toefl-itp-ets-listening.ts [outFile]
 * then import it like any other fixture:
 *   npx ts-node -r ./scripts/md-require-hook.js scripts/import-listening-sources.ts <outFile>
 */

import * as fs from 'fs';
import * as path from 'path';

const PAGE_URL =
  'https://toefl-samples.ets-rschtech-prod.c.ets.org/toefl_www/toefl_itp/test_preparation/sample_questions/level1_section1_listening_comprehension.html';
const DEFAULT_OUT = path.resolve(
  __dirname,
  'fixtures/listening-tests/toefl-itp/ets-level1-sample.json',
);
const TEST_KEY = 'ets-itp-level1-sample';
const ATTRIBUTION =
  'TOEFL ITP Level 1 sample questions and audio © ETS. Audio streams from ETS\'s own player; used for practice with a link to the original.';

interface Clip {
  provider: 'kaltura';
  externalId: string;
  partnerId: number;
  uiconfId: number;
  startSeconds: number;
  endSeconds: number;
  label: string;
}

interface Track {
  name: string; // e.g. level1-track06-partb-questions04
  entryId: string;
  transcript: string[];
}

interface Question {
  number: number;
  answer: string;
  options: { id: string; label: string }[];
  track: Track;
}

function decode(text: string): string {
  return text
    .replace(/<span class="hide">[\s\S]*?<\/span>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;|&#8217;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function fail(message: string): never {
  throw new Error(`ETS page structure changed or unexpected: ${message}`);
}

function parsePage(html: string) {
  const player = /src="https:\/\/cdnapisec\.kaltura\.com\/p\/(\d+)\/sp\/\d+\/embedIframeJs\/uiconf_id\/(\d+)\//.exec(html);
  if (!player) fail('no Kaltura player embed found');
  const partnerId = Number(player[1]);
  const uiconfId = Number(player[2]);

  // Tracks in page order: comment marker, then its iframe entry id, then its transcript.
  const tracks: Track[] = [];
  const trackRe = /<!-- sound player — ([a-z0-9-]+) -->[\s\S]*?entry_id=([0-9a-z_]+)[\s\S]*?<div class="wrap-transcript[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
  for (let m = trackRe.exec(html); m !== null; m = trackRe.exec(html)) {
    const paragraphs = [...m[3]!.matchAll(/<p>([\s\S]*?)<\/p>/g)]
      .map((p) => decode(p[1]!))
      .filter((p) => p !== '' && !p.includes('TRANSCRIPT CONTENT'));
    tracks.push({ name: m[1]!, entryId: m[2]!, transcript: paragraphs });
  }
  if (tracks.length === 0) fail('no audio tracks found');

  // Question blocks appear after their track; attach each to the closest preceding track.
  const questions: Question[] = [];
  const qRe = /<li value="(\d+)" data-answer="([A-D])">([\s\S]*?)<\/ol>/g;
  for (let m = qRe.exec(html); m !== null; m = qRe.exec(html)) {
    const number = Number(m[1]);
    const options = [...m[3]!.matchAll(/<li data-value="([A-D])">([\s\S]*?)<\/li>/g)].map((o) => ({
      id: o[1]!,
      label: decode(o[2]!),
    }));
    if (options.length !== 4) fail(`question ${number} has ${options.length} options`);
    const pad = String(number).padStart(2, '0');
    const track = tracks.find((t) => new RegExp(`questions?${pad}$`).test(t.name));
    if (!track) fail(`no audio track for question ${number}`);
    questions.push({ number, answer: m[2]!, options, track });
  }
  if (questions.length === 0) fail('no questions found');
  return { partnerId, uiconfId, tracks, questions };
}

async function kalturaDurations(partnerId: number, entryIds: string[]): Promise<Map<string, number>> {
  const sessionRes = await fetch(
    `https://cdnapisec.kaltura.com/api_v3/?service=session&action=startWidgetSession&widgetId=_${partnerId}&format=1`,
  );
  const session = (await sessionRes.json()) as { ks?: string };
  if (!session.ks) fail('could not open an anonymous Kaltura widget session');
  const out = new Map<string, number>();
  for (const entryId of entryIds) {
    const res = await fetch(
      `https://cdnapisec.kaltura.com/api_v3/?service=baseEntry&action=get&format=1&entryId=${encodeURIComponent(entryId)}&ks=${encodeURIComponent(session.ks)}`,
    );
    const entry = (await res.json()) as { duration?: number; mediaType?: number };
    if (typeof entry.duration !== 'number' || entry.duration <= 0) fail(`no duration for ${entryId}`);
    if (entry.mediaType !== 5) fail(`${entryId} is not an audio entry`);
    out.set(entryId, Math.ceil(entry.duration));
  }
  return out;
}

function skillTagsFor(prompt: string): string[] {
  const p = prompt.toLowerCase();
  if (/mainly discuss|main point|main idea|main purpose/.test(p)) return ['main-idea'];
  if (/imply|inferred|probably|mean\?/.test(p)) return ['inference'];
  return ['detail'];
}

const PARTS = [
  {
    letter: 'A',
    partCode: 'LISTENING_PART_A',
    instructions:
      'Part A: you will hear short conversations between two people. After each conversation you will hear a question about it. Choose the best answer (A, B, C or D).',
  },
  {
    letter: 'B',
    partCode: 'LISTENING_PART_B',
    instructions:
      'Part B: you will hear a longer conversation, followed by several questions about it. Choose the best answer (A, B, C or D) to each question.',
  },
  {
    letter: 'C',
    partCode: 'LISTENING_PART_C',
    instructions:
      'Part C: you will hear a talk, followed by several questions about it. Choose the best answer (A, B, C or D) to each question.',
  },
] as const;

async function main(): Promise<void> {
  const outFile = path.resolve(process.argv[2] ?? DEFAULT_OUT);
  const html = await (await fetch(PAGE_URL)).text();
  const { partnerId, uiconfId, tracks, questions } = parsePage(html);
  const durations = await kalturaDurations(
    partnerId,
    tracks.map((t) => t.entryId),
  );
  const clip = (track: Track, label: string): Clip => ({
    provider: 'kaltura',
    externalId: track.entryId,
    partnerId,
    uiconfId,
    startSeconds: 0,
    endSeconds: durations.get(track.entryId)!,
    label,
  });

  const parts = PARTS.map((part) => {
    const tag = `part${part.letter.toLowerCase()}`;
    const directions = tracks.find((t) => t.name.includes(`-${tag}-directions`));
    if (!directions) fail(`no directions track for Part ${part.letter}`);
    const partQuestions = questions
      .filter((q) => q.track.name.includes(`-${tag}-`))
      .sort((a, b) => a.number - b.number);
    if (partQuestions.length === 0) fail(`no questions for Part ${part.letter}`);

    const items = partQuestions.map((q, index) => {
      const narrator = [...q.track.transcript].reverse().find((line) => line.startsWith('(Narrator)'));
      const prompt = narrator
        ?.replace(/^\(Narrator\)\s*/, '')
        .replace(/^Question\s+\d+\.\s*/, '')
        .trim();
      if (!prompt || !prompt.endsWith('?')) fail(`no spoken question for question ${q.number}`);
      return {
        position: index + 1,
        prompt,
        options: q.options,
        answerKey: { kind: 'single_choice', acceptedOptionIds: [q.answer] },
        explanation: null,
        skillTags: skillTagsFor(prompt),
        audio: clip(q.track, `Question ${q.number}`),
      };
    });

    const partSeconds =
      durations.get(directions.entryId)! +
      partQuestions.reduce((sum, q) => sum + durations.get(q.track.entryId)!, 0);

    return {
      examCode: 'TOEFL_ITP',
      paperCode: 'LISTENING_COMPREHENSION',
      partCode: part.partCode,
      title: `TOEFL ITP Listening — ETS Level 1 Sample Part ${part.letter}`,
      instructions: part.instructions,
      targetLevel: null,
      videoProvider: 'kaltura',
      videoExternalId: TEST_KEY,
      videoStartSeconds: 0,
      videoEndSeconds: partSeconds,
      audio: clip(directions, `Part ${part.letter} directions`),
      sourceUrl: PAGE_URL,
      attribution: ATTRIBUTION,
      items,
    };
  });

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(parts, null, 2)}\n`);
  const total = parts.reduce((sum, p) => sum + p.items.length, 0);
  console.log(`Wrote ${parts.length} parts / ${total} questions -> ${outFile}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

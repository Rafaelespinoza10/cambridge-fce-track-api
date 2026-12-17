import type { DataSource } from 'typeorm';
import { ListeningSourcesRepository } from '@repositories/mocks/listening-sources.repository';
import type {
  CreateListeningItemData,
  ListeningSourceSafeDto,
} from '@repositories/mocks/listening-sources.repository';
import { EnglishLevel, ListeningSourceStatus } from '@models/enums';
import type { PracticeItemOption, PracticeItemAnswerKey } from '@models/practice-json-types';
import {
  isPracticeItemAnswerKey,
  isPracticeItemOptionArray,
  normalizeSkillTags,
} from '@lib/practice/practice-jsonb-validators';
import { isPracticePartCode } from '@lib/practice/practice-exam-catalog';
import { DEFAULT_EXAM_CODE, findExam } from '@lib/exams/exam-registry';
import { isListeningAudioClip } from '@lib/listening/listening-audio';
import type { ListeningAudioClip } from '@models/listening-audio-types';

export enum ImportListeningSourceErrorCode {
  INVALID_INPUT = 'invalid_input',
}

export class ImportListeningSourceError extends Error {
  constructor(
    message: string,
    readonly code: ImportListeningSourceErrorCode,
  ) {
    super(message);
    this.name = 'ImportListeningSourceError';
  }
}

export interface ImportListeningItemInput {
  position: number;
  prompt: string;
  options: PracticeItemOption[] | null;
  answerKey: PracticeItemAnswerKey;
  explanation: string | null;
  skillTags: string[];
  /** Optional per-question clip (TOEFL ITP). */
  audio?: ListeningAudioClip | null;
}

export interface ImportListeningSourceInput {
  /** Defaults to B2_FIRST, so existing B2 First payloads are unchanged. */
  examCode?: string;
  paperCode: string;
  partCode: string;
  title: string;
  instructions: string;
  targetLevel: EnglishLevel | null;
  videoExternalId: string;
  videoStartSeconds: number;
  videoEndSeconds: number;
  /** Defaults to 'youtube'. Must be one the exam allows (ExamDefinition.listening.providers). */
  videoProvider?: string;
  audio?: ListeningAudioClip | null;
  sourceUrl?: string | null;
  attribution?: string | null;
  items: ImportListeningItemInput[];
}

export interface ListeningSourcesRepositoryPort {
  createSource(data: {
    examCode: string;
    paperCode: string;
    partCode: string;
    title: string;
    instructions: string;
    targetLevel: EnglishLevel | null;
    videoExternalId: string;
    videoStartSeconds: number;
    videoEndSeconds: number;
    videoProvider?: string;
    audio?: ListeningAudioClip | null;
    sourceUrl?: string | null;
    attribution?: string | null;
  }): Promise<{ id: string; created_at: Date }>;
  createItems(sourceId: string, items: CreateListeningItemData[]): Promise<unknown>;
}

export interface ImportListeningSourceServiceDeps {
  listeningSources?: (dataSource: DataSource) => ListeningSourcesRepositoryPort;
}

const DEFAULT_LISTENING_SOURCES_FACTORY = (
  dataSource: DataSource,
): ListeningSourcesRepositoryPort => new ListeningSourcesRepository(dataSource);

const SOURCE_URL_MAX_LENGTH = 2000;
const ATTRIBUTION_MAX_LENGTH = 500;
const TITLE_MAX_LENGTH = 255;
const PROMPT_MAX_LENGTH = 2000;
const EXPLANATION_MAX_LENGTH = 2000;
const MIN_ITEMS = 1;

function invalidInput(message: string): never {
  throw new ImportListeningSourceError(message, ImportListeningSourceErrorCode.INVALID_INPUT);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Persists one admin-curated, real B2 First Listening test: a real official
 * YouTube video plus that test's real published questions/answer key. This
 * is manual curation, never generation — see docs on ListeningSource for why
 * (real Listening audio has no reliable public transcript, and letting an
 * LLM invent questions from an auto-caption would violate the same "never
 * trust the model's memory" rule the Cambridge Knowledge Base already
 * enforces).
 */
export class ImportListeningSourceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly deps: ImportListeningSourceServiceDeps = {},
  ) {}

  async execute(input: ImportListeningSourceInput): Promise<ListeningSourceSafeDto> {
    const examCode = input.examCode ?? DEFAULT_EXAM_CODE;
    const exam = typeof examCode === 'string' ? findExam(examCode) : undefined;
    if (exam === undefined || exam.listening === undefined) {
      invalidInput(`examCode "${String(examCode)}" has no curated Listening support`);
    }
    const listening = exam.listening;
    // B2 First keeps its original wording ("a real B2 First part").
    const examName = exam.code === DEFAULT_EXAM_CODE ? 'B2 First' : exam.label;

    if (!isNonEmptyString(input.paperCode)) invalidInput('paperCode is required');
    if (!isNonEmptyString(input.partCode)) invalidInput('partCode is required');
    if (input.paperCode !== listening.paperCode) {
      invalidInput(
        `Only Listening parts (${listening.paperCode}) can be imported as a ListeningSource`,
      );
    }
    if (!isPracticePartCode(exam.code, input.paperCode, input.partCode)) {
      invalidInput(`${input.paperCode}/${input.partCode} is not a real ${examName} part`);
    }

    const videoProvider = input.videoProvider ?? 'youtube';
    if (!(listening.providers as readonly string[]).includes(videoProvider)) {
      invalidInput(`videoProvider "${String(videoProvider)}" is not allowed for ${exam.code}`);
    }
    const sourceAudio = input.audio ?? null;
    if (sourceAudio !== null && !isListeningAudioClip(sourceAudio)) {
      invalidInput('audio is invalid');
    }
    if (
      sourceAudio !== null &&
      !(listening.providers as readonly string[]).includes(sourceAudio.provider)
    ) {
      invalidInput(`audio.provider "${sourceAudio.provider}" is not allowed for ${exam.code}`);
    }
    const sourceUrl = input.sourceUrl ?? null;
    if (
      sourceUrl !== null &&
      (typeof sourceUrl !== 'string' ||
        sourceUrl.length > SOURCE_URL_MAX_LENGTH ||
        !/^https:\/\//.test(sourceUrl))
    ) {
      invalidInput('sourceUrl must be an https URL');
    }
    const attribution = input.attribution ?? null;
    if (
      attribution !== null &&
      (typeof attribution !== 'string' || attribution.length > ATTRIBUTION_MAX_LENGTH)
    ) {
      invalidInput('attribution is invalid');
    }

    const title = isNonEmptyString(input.title)
      ? input.title.trim()
      : invalidInput('title is required');
    if (title.length > TITLE_MAX_LENGTH)
      invalidInput(`title exceeds ${TITLE_MAX_LENGTH} characters`);

    const instructions = isNonEmptyString(input.instructions)
      ? input.instructions.trim()
      : invalidInput('instructions is required');

    if (input.targetLevel !== null && !Object.values(EnglishLevel).includes(input.targetLevel)) {
      invalidInput('targetLevel must be a valid English level or null');
    }

    if (!isNonEmptyString(input.videoExternalId)) invalidInput('videoExternalId is required');
    if (!Number.isInteger(input.videoStartSeconds) || input.videoStartSeconds < 0) {
      invalidInput('videoStartSeconds must be a non-negative integer');
    }
    if (
      !Number.isInteger(input.videoEndSeconds) ||
      input.videoEndSeconds <= input.videoStartSeconds
    ) {
      invalidInput('videoEndSeconds must be an integer greater than videoStartSeconds');
    }

    if (
      !Array.isArray(input.items) ||
      input.items.length < MIN_ITEMS ||
      input.items.length > listening.maxItemsPerPart
    ) {
      invalidInput(
        `items must contain between ${MIN_ITEMS} and ${listening.maxItemsPerPart} entries`,
      );
    }

    const items: CreateListeningItemData[] = input.items.map((item, index) => {
      if (typeof item.position !== 'number' || !Number.isInteger(item.position)) {
        invalidInput(`items[${index}].position must be an integer`);
      }
      if (!isNonEmptyString(item.prompt) || item.prompt.length > PROMPT_MAX_LENGTH) {
        invalidInput(
          `items[${index}].prompt is required and must be at most ${PROMPT_MAX_LENGTH} characters`,
        );
      }
      if (item.options !== null && !isPracticeItemOptionArray(item.options)) {
        invalidInput(`items[${index}].options is invalid`);
      }
      if (!isPracticeItemAnswerKey(item.answerKey)) {
        invalidInput(`items[${index}].answerKey is invalid`);
      }
      if (
        item.explanation !== null &&
        (typeof item.explanation !== 'string' || item.explanation.length > EXPLANATION_MAX_LENGTH)
      ) {
        invalidInput(`items[${index}].explanation is invalid`);
      }
      const itemAudio = item.audio ?? null;
      if (itemAudio !== null && !isListeningAudioClip(itemAudio)) {
        invalidInput(`items[${index}].audio is invalid`);
      }
      if (
        itemAudio !== null &&
        !(listening.providers as readonly string[]).includes(itemAudio.provider)
      ) {
        invalidInput(`items[${index}].audio.provider is not allowed for ${exam.code}`);
      }
      return {
        position: item.position,
        prompt: item.prompt.trim(),
        options: item.options,
        answerKey: item.answerKey,
        explanation: item.explanation,
        skillTags: normalizeSkillTags(item.skillTags),
        ...(itemAudio !== null ? { audio: itemAudio } : {}),
      };
    });

    const positions = items.map((i) => i.position).sort((a, b) => a - b);
    const expectedPositions = Array.from({ length: items.length }, (_, i) => i + 1);
    if (JSON.stringify(positions) !== JSON.stringify(expectedPositions)) {
      invalidInput('item positions must be exactly 1..N with no gaps or duplicates');
    }

    const factory = this.deps.listeningSources ?? DEFAULT_LISTENING_SOURCES_FACTORY;
    const repo = factory(this.dataSource);

    const source = await repo.createSource({
      examCode: exam.code,
      paperCode: input.paperCode,
      partCode: input.partCode,
      title,
      instructions,
      targetLevel: input.targetLevel,
      videoExternalId: input.videoExternalId.trim(),
      videoStartSeconds: input.videoStartSeconds,
      videoEndSeconds: input.videoEndSeconds,
      // Only sent when they differ from the B2 First defaults, so a B2 import
      // issues exactly the same insert as before.
      ...(videoProvider !== 'youtube' ? { videoProvider } : {}),
      ...(sourceAudio !== null ? { audio: sourceAudio } : {}),
      ...(sourceUrl !== null ? { sourceUrl } : {}),
      ...(attribution !== null ? { attribution } : {}),
    });
    await repo.createItems(source.id, items);

    return {
      id: source.id,
      examCode: exam.code,
      paperCode: input.paperCode,
      partCode: input.partCode,
      title,
      instructions,
      targetLevel: input.targetLevel,
      videoProvider,
      videoExternalId: input.videoExternalId.trim(),
      videoStartSeconds: input.videoStartSeconds,
      videoEndSeconds: input.videoEndSeconds,
      status: ListeningSourceStatus.ACTIVE,
      itemCount: items.length,
      createdAt: source.created_at,
      audio: sourceAudio,
      sourceUrl,
      attribution,
    };
  }
}

import { getDatabaseConnection } from '@lib/shared/database';
import { DEFAULT_EXAM_CODE, findExam } from '@lib/exams/exam-registry';
import { PRACTICE_EXAM_CATALOG, findPaperInCatalog } from '@lib/practice/practice-exam-catalog';
import { ExamType } from '@models/enums';
import { getSkillAccentColor } from '@lib/shared/skill-display';
import { ProgressRepository } from '@repositories/progress/progress.repository';
import {
  calculateStreak,
  createError,
  getCurrentWeekBounds,
  getLastNWeekStarts,
  roundTwo,
} from '@lib/progress/progress-library';
import {
  CAMBRIDGE_SCALE_MAX,
  CAMBRIDGE_SCALE_MIN,
  LEVEL_BANDS,
} from '@lib/mocks/estimate-mock-level';
import { getUserTimeZone } from '../planning/resolve-user-local-day';
import { resolveLocalDay } from '@lib/shared/timezone';
import type {
  ActivityHeatmapResponse,
  ExamGoalMetric,
  ExamPartMetricsResponse,
  LastMockMetric,
  MetricsResponse,
  MockScoreTrendResponse,
  RecentActivityMetric,
  ScoreEvolutionResponse,
  SkillMetric,
  SkillProgressMetric,
  WritingMetricsResponse,
} from '../../interfaces/progress/progress.interface';

const SKILL_LOOKBACK_DAYS = 30;
const MONTHLY_WEEKS = 4;
const RECENT_ACTIVITIES_LIMIT = 5;

/** Practice-catalog labels for the exam-part view of exams without exam_sections. */
function stripSectionPrefix(label: string): string {
  return label.replace(/^(Section|Paper)\s+\d+\s+-\s+/, '');
}

function kebab(code: string): string {
  return code.toLowerCase().replace(/_/g, '-');
}

export interface PracticePartMetricRow {
  paperCode: string;
  partCode: string;
  completedAttempts: number;
  correctCount: number | null;
  totalCount: number | null;
  averageScore: number;
  lastAttemptAt: Date;
}

/** Pure: labels each (paper, part) row from the exam's practice catalog. */
export function buildPracticePartMetrics(
  examCode: string,
  rows: PracticePartMetricRow[],
): ExamPartMetricsResponse {
  return {
    parts: rows.map((row) => {
      const paper = findPaperInCatalog(PRACTICE_EXAM_CATALOG, examCode, row.paperCode);
      const part = paper?.parts.find((p) => p.code === row.partCode);
      return {
        sectionSlug: kebab(row.partCode),
        sectionName: part?.label ?? row.partCode,
        skillSlug: kebab(row.paperCode),
        skillName: paper ? stripSectionPrefix(paper.label) : row.paperCode,
        completedAttempts: row.completedAttempts,
        correctCount: row.correctCount,
        totalCount: row.totalCount,
        averageScore: roundTwo(row.averageScore),
        lastAttemptAt: row.lastAttemptAt.toISOString(),
      };
    }),
  };
}

/** Pure: an exam's mock-trend scale/bands, or null when it has no estimated scale. */
export function resolveMockTrendScale(examCode: string): {
  examType: ExamType;
  bands: MockScoreTrendResponse['bands'];
  scoreScaleMin: number;
  scoreScaleMax: number;
} | null {
  const exam = findExam(examCode);
  if (
    exam === undefined ||
    exam.scoring.estimate === undefined ||
    exam.scoring.levelBands === undefined ||
    !(Object.values(ExamType) as string[]).includes(exam.code)
  ) {
    return null;
  }
  return {
    examType: exam.code as ExamType,
    bands: [...exam.scoring.levelBands],
    scoreScaleMin: exam.scoring.min,
    scoreScaleMax: exam.scoring.max,
  };
}

class ProgressService {
  async getMetrics(userId: string): Promise<MetricsResponse> {
    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);

    // One lookup, shared by every query that buckets instants into days or
    // weeks. Always a zone Postgres accepts — see getUserTimeZone.
    const timeZone = await getUserTimeZone(ds, userId);

    const { weekStart, weekEnd } = getCurrentWeekBounds(timeZone);
    const weekStarts = getLastNWeekStarts(MONTHLY_WEEKS, timeZone);
    const skillLookbackDate = (() => {
      const { localDate } = resolveLocalDay(new Date(), timeZone);
      const [year, month, day] = localDate.split('-').map(Number) as [number, number, number];
      const d = new Date(Date.UTC(year, month - 1, day - SKILL_LOOKBACK_DAYS));
      return d.toISOString().split('T')[0]!;
    })();

    const [
      activityStats,
      scoreStats,
      skillAverages,
      studyDates,
      lastMock,
      monthlyRows,
      recentRows,
      activeGoal,
      overallRows,
    ] = await Promise.all([
      repo.getWeeklyActivityStats(userId, weekStart, weekEnd),
      repo.getWeeklyScoreStats(userId, weekStart, weekEnd, timeZone),
      repo.getSkillAverages(userId, skillLookbackDate, timeZone),
      repo.getStudyDates(userId, timeZone),
      repo.getLastMock(userId),
      repo.getMonthlySkillProgress(userId, weekStarts[0]!, timeZone),
      repo.getRecentActivities(userId, RECENT_ACTIVITIES_LIMIT, timeZone),
      repo.getActiveGoal(userId),
      repo.getOverallWeeklyScores(userId, weekStarts[0]!, timeZone),
    ]);

    // ── Strongest / weakest skill ──────────────────────────────────────────────
    let strongestSkill: SkillMetric | null = null;
    let weakestSkill: SkillMetric | null = null;

    if (skillAverages.length > 0) {
      const sorted = [...skillAverages].sort((a, b) => b.avgScore - a.avgScore);
      const best = sorted[0]!;
      const worst = sorted[sorted.length - 1]!;
      strongestSkill = { skill: best.skillName, score: roundTwo(best.avgScore) };
      if (sorted.length > 1) {
        weakestSkill = { skill: worst.skillName, score: roundTwo(worst.avgScore) };
      }
    }

    // ── Last mock ──────────────────────────────────────────────────────────────
    let lastMockMetric: LastMockMetric | null = null;
    if (lastMock !== null) {
      lastMockMetric = {
        id: lastMock.id,
        name: lastMock.name,
        date: lastMock.taken_at ? lastMock.taken_at.toISOString().split('T')[0]! : null,
        standardizedScore:
          lastMock.estimated_standardized_score === null
            ? null
            : Number(lastMock.estimated_standardized_score),
        scoreScale: lastMock.score_scale,
      };
    }

    // ── Monthly progress by skill ──────────────────────────────────────────────
    const skillMap = new Map<string, Map<string, number>>();
    for (const row of monthlyRows) {
      if (!skillMap.has(row.skillName)) {
        skillMap.set(row.skillName, new Map());
      }
      skillMap.get(row.skillName)!.set(row.weekStart, roundTwo(row.avgScore));
    }

    const monthlyProgressBySkill: SkillProgressMetric[] = [];
    for (const [skill, weekData] of skillMap) {
      const weeklyScores = weekStarts.map((ws) => weekData.get(ws) ?? null);
      monthlyProgressBySkill.push({ skill, weeklyScores });
    }
    monthlyProgressBySkill.sort((a, b) => a.skill.localeCompare(b.skill));

    // ── Recent activities ──────────────────────────────────────────────────────
    const recentActivities: RecentActivityMetric[] = recentRows.map((r) => ({
      id: r.id,
      title: r.title,
      skill: r.skillName,
      score: r.score !== null ? roundTwo(r.score) : null,
      date: r.date,
      source: r.source,
      plannedActivityId: r.plannedActivityId,
    }));

    // ── Exam goal ──────────────────────────────────────────────────────────────
    let examGoal: ExamGoalMetric | null = null;
    if (activeGoal !== null && activeGoal.target_date !== null && activeGoal.target_exam !== null) {
      const todayLocal = resolveLocalDay(new Date(), timeZone).localDate;
      const [todayYear, todayMonth, todayDay] = todayLocal.split('-').map(Number) as [
        number,
        number,
        number,
      ];
      const todayMs = Date.UTC(todayYear, todayMonth - 1, todayDay);
      const examMs = new Date(activeGoal.target_date).getTime();
      const daysUntilExam = Math.ceil((examMs - todayMs) / 86_400_000);
      examGoal = {
        examName: activeGoal.target_exam,
        targetDate: activeGoal.target_date,
        daysUntilExam,
      };
    }

    // ── Overall weekly scores ──────────────────────────────────────────────────
    const overallMap = new Map(overallRows.map((r) => [r.weekStart, roundTwo(r.avgScore)]));
    const overallWeeklyScores = weekStarts.map((ws) => overallMap.get(ws) ?? null);

    return {
      weeklyActivities: {
        completed: activityStats.completed,
        planned: activityStats.total,
      },
      studyMinutes: scoreStats.studyMinutes,
      weeklyAvgScore: scoreStats.avgScore !== null ? roundTwo(scoreStats.avgScore) : null,
      strongestSkill,
      weakestSkill,
      studyStreak: calculateStreak(studyDates, timeZone),
      lastMock: lastMockMetric,
      monthlyProgressBySkill,
      overallWeeklyScores,
      recentActivities,
      examGoal,
    };
  }

  /**
   * `examCode` omitted (or B2_FIRST) = the original exam_sections-based view,
   * unchanged. Any other registered exam = Practice + curated Listening
   * accuracy grouped by its practice-catalog parts.
   */
  async getExamPartMetrics(userId: string, examCode?: string): Promise<ExamPartMetricsResponse> {
    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);
    if (examCode !== undefined && examCode !== DEFAULT_EXAM_CODE) {
      const exam = findExam(examCode);
      if (exam === undefined) throw createError('Unknown examCode', 400);
      const partRows = await repo.getPracticePartMetricsForExam(userId, exam.code);
      return buildPracticePartMetrics(exam.code, partRows);
    }
    const rows = await repo.getExamPartMetrics(userId);

    return {
      parts: rows.map((row) => ({
        sectionSlug: row.sectionSlug,
        sectionName: row.sectionName,
        skillSlug: row.skillSlug,
        skillName: row.skillName,
        completedAttempts: row.completedAttempts,
        correctCount: row.correctCount,
        totalCount: row.totalCount,
        averageScore: roundTwo(row.averageScore),
        lastAttemptAt: row.lastAttemptAt.toISOString(),
      })),
    };
  }

  async getWritingMetrics(userId: string): Promise<WritingMetricsResponse> {
    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);
    const { criteria, summary } = await repo.getWritingMetrics(userId);

    return {
      criteria: criteria.map((row) => ({
        criterion: row.criterion,
        averageBand: roundTwo(row.averageBand),
        maxBand: 5,
      })),
      overallAverageBand:
        summary.overallAverageBand !== null ? roundTwo(summary.overallAverageBand) : null,
      maxBand: 20,
      completedCount: summary.completedCount,
      lastAttemptAt: summary.lastAttemptAt !== null ? summary.lastAttemptAt.toISOString() : null,
    };
  }

  async getScoreEvolution(
    userId: string,
    from: string,
    to: string,
  ): Promise<ScoreEvolutionResponse> {
    const fromDate = new Date(from);
    if (isNaN(fromDate.getTime())) throw createError('from must be a valid date', 400);
    const toDate = new Date(to);
    if (isNaN(toDate.getTime())) throw createError('to must be a valid date', 400);

    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);
    const timeZone = await getUserTimeZone(ds, userId);
    const rows = await repo.getScoreEvolution(userId, from, to, timeZone);

    return {
      scores: rows.map((row) => ({
        attemptedAt: row.occurredAt.toISOString(),
        skill: {
          slug: row.skillSlug,
          name: row.skillName,
          accentColor: getSkillAccentColor(row.skillSlug),
        },
        percentage: roundTwo(row.percentage),
      })),
    };
  }

  /** `examCode` omitted = B2 First, exactly as before; other exams use their registry scale/bands. */
  async getMockScoreTrend(userId: string, examCode?: string): Promise<MockScoreTrendResponse> {
    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);
    if (examCode !== undefined && examCode !== DEFAULT_EXAM_CODE) {
      const scale = resolveMockTrendScale(examCode);
      if (scale === null) throw createError('examCode has no estimated mock scale', 400);
      const examRows = await repo.getMockScoreTrend(userId, scale.examType);
      return {
        points: examRows.map((row) => ({
          takenAt: row.takenAt.toISOString(),
          standardizedScore: roundTwo(row.standardizedScore),
          level: row.level,
        })),
        bands: scale.bands,
        scoreScaleMin: scale.scoreScaleMin,
        scoreScaleMax: scale.scoreScaleMax,
      };
    }
    const rows = await repo.getMockScoreTrend(userId);

    return {
      points: rows.map((row) => ({
        takenAt: row.takenAt.toISOString(),
        standardizedScore: roundTwo(row.standardizedScore),
        level: row.level,
      })),
      bands: [...LEVEL_BANDS],
      scoreScaleMin: CAMBRIDGE_SCALE_MIN,
      scoreScaleMax: CAMBRIDGE_SCALE_MAX,
    };
  }

  async getActivityHeatmap(
    userId: string,
    from: string,
    to: string,
  ): Promise<ActivityHeatmapResponse> {
    const fromDate = new Date(from);
    if (isNaN(fromDate.getTime())) throw createError('from must be a valid date', 400);
    const toDate = new Date(to);
    if (isNaN(toDate.getTime())) throw createError('to must be a valid date', 400);

    const ds = await getDatabaseConnection();
    const repo = new ProgressRepository(ds);
    const timeZone = await getUserTimeZone(ds, userId);
    const days = await repo.getActivityHeatmap(userId, from, to, timeZone);

    return { days };
  }
}

export { ProgressService };

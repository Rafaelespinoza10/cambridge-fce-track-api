import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Daily sessions become exam-scoped. `exam_code` is nullable and NULL means
 * B2 First, so every existing row keeps its meaning and B2 First inserts are
 * unchanged. The one-session-per-day index is rebuilt (same name, so the
 * service's idempotency catch still matches it) to be per exam: a learner can
 * have one B2 First and one TOEFL ITP session on the same day.
 */
export class AddDailySessionExamCode1788500000000 implements MigrationInterface {
  name = 'AddDailySessionExamCode1788500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "daily_sessions" ADD COLUMN "exam_code" varchar(50)`);
    await queryRunner.query(`DROP INDEX "uq_daily_sessions_user_session_date"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_daily_sessions_user_session_date" ON "daily_sessions" ("user_id", "session_date", (COALESCE("exam_code", 'B2_FIRST'))) WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Fails if a user already has two sessions (different exams) on one day —
    // soft-delete the non-B2 ones first.
    await queryRunner.query(`DROP INDEX "uq_daily_sessions_user_session_date"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_daily_sessions_user_session_date" ON "daily_sessions" ("user_id", "session_date") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(`ALTER TABLE "daily_sessions" DROP COLUMN "exam_code"`);
  }
}

import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Additive only: per-item audio clips (TOEFL ITP plays one clip per
 * question), a part-level clip, and attribution for curated third-party
 * sources. Every column is nullable, so existing B2 First rows are untouched.
 */
export class AddListeningAudioClips1788400000000 implements MigrationInterface {
  name = 'AddListeningAudioClips1788400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "listening_sources" ADD COLUMN "audio" jsonb`);
    await queryRunner.query(`ALTER TABLE "listening_sources" ADD COLUMN "source_url" text`);
    await queryRunner.query(`ALTER TABLE "listening_sources" ADD COLUMN "attribution" text`);
    await queryRunner.query(`ALTER TABLE "listening_items" ADD COLUMN "audio" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "listening_items" DROP COLUMN "audio"`);
    await queryRunner.query(`ALTER TABLE "listening_sources" DROP COLUMN "attribution"`);
    await queryRunner.query(`ALTER TABLE "listening_sources" DROP COLUMN "source_url"`);
    await queryRunner.query(`ALTER TABLE "listening_sources" DROP COLUMN "audio"`);
  }
}

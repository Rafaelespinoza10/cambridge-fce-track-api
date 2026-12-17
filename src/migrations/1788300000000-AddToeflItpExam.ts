import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddToeflItpExam1788300000000 implements MigrationInterface {
  name = 'AddToeflItpExam1788300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "target_exam_enum" ADD VALUE IF NOT EXISTS 'TOEFL_ITP'`);
    await queryRunner.query(`ALTER TYPE "exam_type_enum" ADD VALUE IF NOT EXISTS 'TOEFL_ITP'`);
  }

  public async down(): Promise<void> {
    // Postgres has no ALTER TYPE ... DROP VALUE; same policy as this
    // codebase's other enum-add-only migrations.
    throw new Error(
      'AddToeflItpExam cannot be reverted: Postgres has no ALTER TYPE ... DROP VALUE',
    );
  }
}

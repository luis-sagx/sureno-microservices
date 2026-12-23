import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductImageUrl2026121800000 implements MigrationInterface {
  name = 'AddProductImageUrl2026121800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "product" ADD COLUMN "imagen_url" varchar(2048)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "product" DROP COLUMN "imagen_url"');
  }
}

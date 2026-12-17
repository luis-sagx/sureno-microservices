import { MigrationInterface, QueryRunner } from 'typeorm';

const referenceDegrees: ReadonlyArray<readonly [string, number]> = [
  ['Aguardiente Diamante', 26],
  ['Blue Vodka', 9],
  ['Media Caña Sureña', 30],
  ['Caña Sureña', 30],
  ['Cocktail Sabor a Durazno', 5],
  ['Cocktail Sabor a Maracuyá', 5],
  ['Licor de Cannabis', 6],
  ['Media Ron Oro', 15],
  ['Ron Oro', 15],
  ['Vodka Seco Glacial', 12],
  ['Whisky Red Diez', 16],
];

export class AddProductAlcoholDegree2026121600000 implements MigrationInterface {
  name = 'AddProductAlcoholDegree2026121600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "product" ADD COLUMN "grado_alcohol" real');
    for (const [name, degree] of referenceDegrees) {
      await queryRunner.query(
        'UPDATE "product" SET "grado_alcohol" = $1 WHERE "nombre" = $2',
        [degree, name],
      );
    }
    await queryRunner.query(
      'ALTER TABLE "product" ADD CONSTRAINT "ck_product_alcohol_degree" CHECK ("grado_alcohol" IS NULL OR ("grado_alcohol" >= 0 AND "grado_alcohol" <= 100))',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "product" DROP CONSTRAINT "ck_product_alcohol_degree"');
    await queryRunner.query('ALTER TABLE "product" DROP COLUMN "grado_alcohol"');
  }
}

import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrders1700000000000 implements MigrationInterface {
  name = 'CreateOrders1700000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE cart_item (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        product_id uuid NOT NULL,
        presentation_id uuid NOT NULL,
        quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
        added_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_cart_user_presentation UNIQUE (user_id, presentation_id)
      )
    `);
    await queryRunner.query(`CREATE INDEX ix_cart_user ON cart_item(user_id)`);
    await queryRunner.query(`
      CREATE TABLE customer_order (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        customer_segment varchar(3) NOT NULL CHECK (customer_segment IN ('B2B', 'B2C')),
        status varchar(24) NOT NULL CHECK (status IN ('PENDING_REVIEW','CONFIRMED','REJECTED','PREPARING','READY_FOR_DELIVERY','DELIVERED')),
        total numeric(12,2) NOT NULL CHECK (total > 0),
        currency char(3) NOT NULL DEFAULT 'USD',
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`CREATE INDEX ix_order_user_created ON customer_order(user_id, created_at DESC)`);
    await queryRunner.query(`CREATE INDEX ix_order_status_created ON customer_order(status, created_at)`);
    await queryRunner.query(`
      CREATE TABLE order_item (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id uuid NOT NULL REFERENCES customer_order(id) ON DELETE CASCADE,
        product_id uuid NOT NULL,
        product_name varchar(180) NOT NULL,
        presentation_id uuid NOT NULL,
        presentation_type varchar(8) NOT NULL CHECK (presentation_type IN ('UNIDAD', 'CAJA')),
        units_per_presentation integer NOT NULL CHECK (units_per_presentation > 0),
        quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
        unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
        line_total numeric(12,2) NOT NULL CHECK (line_total >= 0)
      )
    `);
    await queryRunner.query(`CREATE INDEX ix_order_item_order ON order_item(order_id)`);
    await queryRunner.query(`
      CREATE TABLE order_status_history (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id uuid NOT NULL REFERENCES customer_order(id) ON DELETE CASCADE,
        previous_status varchar(24),
        new_status varchar(24) NOT NULL,
        actor_user_id uuid,
        note varchar(500),
        changed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`CREATE INDEX ix_order_history_order ON order_status_history(order_id, changed_at)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE order_status_history');
    await queryRunner.query('DROP TABLE order_item');
    await queryRunner.query('DROP TABLE customer_order');
    await queryRunner.query('DROP TABLE cart_item');
  }
}

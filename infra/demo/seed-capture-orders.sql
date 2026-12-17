-- Local screenshot data only. Run with psql -v demo_user_id=<customer UUID>.
-- Inserts one B2C cart and two sample orders without changing existing orders.

BEGIN;

INSERT INTO cart_item (user_id, product_id, presentation_id, quantity)
VALUES
  (:'demo_user_id'::uuid, '1697816d-a567-4347-b6d4-5d9fb50ef35d', '78935cff-1558-4718-9193-fdaae89adac9', 2),
  (:'demo_user_id'::uuid, 'f942e42e-5dbf-4ebd-a68d-5d3451340c8f', '76f43376-6a3f-4c78-9989-11759534cc33', 2)
ON CONFLICT (user_id, presentation_id)
DO UPDATE SET product_id = EXCLUDED.product_id,
              quantity = EXCLUDED.quantity,
              added_at = CURRENT_TIMESTAMP;

WITH demo_order AS (
  INSERT INTO customer_order (user_id, customer_segment, status, total, created_at, updated_at)
  SELECT :'demo_user_id'::uuid, 'B2C', 'PREPARING', 46.00,
         CURRENT_TIMESTAMP - INTERVAL '3 days', CURRENT_TIMESTAMP - INTERVAL '1 day'
  WHERE NOT EXISTS (
    SELECT 1 FROM customer_order o
    JOIN order_status_history h ON h.order_id = o.id
    WHERE o.user_id = :'demo_user_id'::uuid
      AND h.note = 'Datos de prueba para capturas: en preparación'
  )
  RETURNING id
), demo_items AS (
  INSERT INTO order_item
    (order_id, product_id, product_name, presentation_id, presentation_type,
     units_per_presentation, quantity, unit_price, line_total)
  SELECT o.id, item.product_id, item.product_name, item.presentation_id,
         item.presentation_type, item.units_per_presentation, item.quantity,
         item.unit_price, item.line_total
  FROM demo_order o
  CROSS JOIN (VALUES
    ('c993822b-84fc-470d-a58b-20b2c9b49755'::uuid, 'Blue Vodka',
     'bd23212d-4c25-48ed-8adc-6a65b0cb0a30'::uuid, 'CAJA', 12, 1, 36.00, 36.00),
    ('ce935fa6-42c4-4169-a8ca-bc28b39a33c0'::uuid, 'Caña Sureña',
     'cc0f33f2-0b9c-4c14-8321-9f729d5644e2'::uuid, 'UNIDAD', 1, 2, 5.00, 10.00)
  ) AS item(product_id, product_name, presentation_id, presentation_type,
            units_per_presentation, quantity, unit_price, line_total)
  RETURNING id
)
INSERT INTO order_status_history (order_id, previous_status, new_status, note, changed_at)
SELECT o.id, status.previous_status, status.new_status, status.note,
       CURRENT_TIMESTAMP + status.time_offset
FROM demo_order o
CROSS JOIN (VALUES
  (NULL::varchar, 'PENDING_REVIEW'::varchar,
   'Datos de prueba para capturas: solicitud recibida'::varchar, -INTERVAL '3 days'),
  ('PENDING_REVIEW'::varchar, 'CONFIRMED'::varchar,
   'Datos de prueba para capturas: pedido confirmado'::varchar, -INTERVAL '2 days'),
  ('CONFIRMED'::varchar, 'PREPARING'::varchar,
   'Datos de prueba para capturas: en preparación'::varchar, -INTERVAL '1 day')
) AS status(previous_status, new_status, note, time_offset);

WITH demo_order AS (
  INSERT INTO customer_order (user_id, customer_segment, status, total, created_at, updated_at)
  SELECT :'demo_user_id'::uuid, 'B2C', 'DELIVERED', 35.00,
         CURRENT_TIMESTAMP - INTERVAL '7 days', CURRENT_TIMESTAMP - INTERVAL '4 days'
  WHERE NOT EXISTS (
    SELECT 1 FROM customer_order o
    JOIN order_status_history h ON h.order_id = o.id
    WHERE o.user_id = :'demo_user_id'::uuid
      AND h.note = 'Datos de prueba para capturas: entregado'
  )
  RETURNING id
), demo_items AS (
  INSERT INTO order_item
    (order_id, product_id, product_name, presentation_id, presentation_type,
     units_per_presentation, quantity, unit_price, line_total)
  SELECT o.id, item.product_id, item.product_name, item.presentation_id,
         item.presentation_type, item.units_per_presentation, item.quantity,
         item.unit_price, item.line_total
  FROM demo_order o
  CROSS JOIN (VALUES
    ('1697816d-a567-4347-b6d4-5d9fb50ef35d'::uuid, 'Cocktail Sabor a Maracuyá',
     '78935cff-1558-4718-9193-fdaae89adac9'::uuid, 'UNIDAD', 1, 3, 5.00, 15.00),
    ('f942e42e-5dbf-4ebd-a68d-5d3451340c8f'::uuid, 'Ron Oro',
     '76f43376-6a3f-4c78-9989-11759534cc33'::uuid, 'UNIDAD', 1, 2, 10.00, 20.00)
  ) AS item(product_id, product_name, presentation_id, presentation_type,
            units_per_presentation, quantity, unit_price, line_total)
  RETURNING id
)
INSERT INTO order_status_history (order_id, previous_status, new_status, note, changed_at)
SELECT o.id, status.previous_status, status.new_status, status.note,
       CURRENT_TIMESTAMP + status.time_offset
FROM demo_order o
CROSS JOIN (VALUES
  (NULL::varchar, 'PENDING_REVIEW'::varchar,
   'Datos de prueba para capturas: solicitud recibida'::varchar, -INTERVAL '7 days'),
  ('PENDING_REVIEW'::varchar, 'CONFIRMED'::varchar,
   'Datos de prueba para capturas: pedido confirmado'::varchar, -INTERVAL '6 days'),
  ('CONFIRMED'::varchar, 'PREPARING'::varchar,
   'Datos de prueba para capturas: en preparación'::varchar, -INTERVAL '5 days'),
  ('PREPARING'::varchar, 'READY_FOR_DELIVERY'::varchar,
   'Datos de prueba para capturas: listo para entrega'::varchar, -INTERVAL '4 days 12 hours'),
  ('READY_FOR_DELIVERY'::varchar, 'DELIVERED'::varchar,
   'Datos de prueba para capturas: entregado'::varchar, -INTERVAL '4 days')
) AS status(previous_status, new_status, note, time_offset);

COMMIT;

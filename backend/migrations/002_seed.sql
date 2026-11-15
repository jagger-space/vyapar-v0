INSERT INTO users (id, username, password_hash, full_name, role)
VALUES
  (
    '00000000-0000-4000-8000-000000000001',
    'admin',
    crypt('Admin@123', gen_salt('bf')),
    'Store Admin',
    'ADMIN'
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'associate',
    crypt('Assoc@123', gen_salt('bf')),
    'Store Associate',
    'ASSOCIATE'
  )
ON CONFLICT (username) DO NOTHING;

INSERT INTO categories (id, name, description)
VALUES
  (
    '10000000-0000-4000-8000-000000000001',
    'Commercial Appliances',
    'Heavy-duty appliances for shops, kitchens, and commercial facilities.'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Industrial Spare Parts',
    'Replacement parts and components for industrial equipment.'
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    'Household Appliances',
    'Everyday electrical appliances for home use.'
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    'Tools & Accessories',
    'Professional hand tools, power tools, and workshop accessories.'
  )
ON CONFLICT (name) DO NOTHING;

INSERT INTO products (
  id,
  category_id,
  sku,
  name,
  description,
  unit_price,
  cost_price,
  stock_qty,
  reorder_level
)
VALUES
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'CMP-001',
    'Commercial Refrigerator 600L',
    'Stainless-steel upright refrigerator for commercial kitchens.',
    125000.00,
    101500.00,
    8,
    2
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'CMP-002',
    'Glass Display Freezer 400L',
    'Energy-efficient glass-top freezer for retail display.',
    85000.00,
    68200.00,
    6,
    2
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'CMP-003',
    'Planetary Mixer 20L',
    'Three-speed commercial mixer with stainless-steel bowl.',
    42000.00,
    33500.00,
    5,
    2
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000002',
    'ISP-001',
    'Deep Groove Ball Bearing 6205',
    'Sealed high-speed bearing for motors and machinery.',
    650.00,
    410.00,
    45,
    10
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000002',
    'ISP-002',
    'V-Belt B-52',
    'Industrial rubber drive belt for pumps and compressors.',
    780.00,
    500.00,
    32,
    8
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000002',
    'ISP-003',
    'Contactor 32A Three Pole',
    'Three-pole AC contactor for industrial control panels.',
    2350.00,
    1780.00,
    18,
    5
  ),
  (
    '20000000-0000-4000-8000-000000000007',
    '10000000-0000-4000-8000-000000000003',
    'HHA-001',
    'Microwave Oven 25L',
    'Digital convection microwave with preset cooking modes.',
    12400.00,
    9650.00,
    14,
    4
  ),
  (
    '20000000-0000-4000-8000-000000000008',
    '10000000-0000-4000-8000-000000000003',
    'HHA-002',
    'Top Load Washing Machine 7kg',
    'Fully automatic top-load washer with inverter motor.',
    22900.00,
    18600.00,
    9,
    3
  ),
  (
    '20000000-0000-4000-8000-000000000009',
    '10000000-0000-4000-8000-000000000003',
    'HHA-003',
    'Induction Cooktop 2000W',
    'Portable induction cooktop with touch controls.',
    3200.00,
    2380.00,
    21,
    6
  ),
  (
    '20000000-0000-4000-8000-000000000010',
    '10000000-0000-4000-8000-000000000004',
    'TLA-001',
    'Cordless Drill 18V',
    'Two-speed cordless drill with battery and charger.',
    6500.00,
    4725.00,
    17,
    5
  ),
  (
    '20000000-0000-4000-8000-000000000011',
    '10000000-0000-4000-8000-000000000004',
    'TLA-002',
    'Angle Grinder 900W',
    'Compact angle grinder with adjustable side handle.',
    4100.00,
    2950.00,
    13,
    4
  ),
  (
    '20000000-0000-4000-8000-000000000012',
    '10000000-0000-4000-8000-000000000004',
    'TLA-003',
    'Adjustable Wrench 12 Inch',
    'Chrome-vanadium adjustable wrench with comfort grip.',
    850.00,
    540.00,
    38,
    10
  )
ON CONFLICT (sku) DO NOTHING;

INSERT INTO bills (
  id,
  bill_number,
  customer_name,
  customer_phone,
  subtotal,
  tax_amount,
  discount_amount,
  total_amount,
  payment_method,
  status,
  created_by,
  created_at,
  updated_at
)
VALUES (
  '30000000-0000-4000-8000-000000000001',
  'DEMO-0001',
  'Demo Customer',
  '9999999999',
  8200.00,
  1476.00,
  0.00,
  9676.00,
  'UPI',
  'COMPLETED',
  '00000000-0000-4000-8000-000000000002',
  NOW() - INTERVAL '1 day',
  NOW() - INTERVAL '1 day'
)
ON CONFLICT (bill_number) DO NOTHING;

INSERT INTO bill_items (
  id,
  bill_id,
  product_id,
  quantity,
  unit_price,
  line_total,
  created_at
)
VALUES
  (
    '40000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000010',
    1,
    6500.00,
    6500.00,
    NOW() - INTERVAL '1 day'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000012',
    2,
    850.00,
    1700.00,
    NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory_txns (
  id,
  product_id,
  bill_id,
  txn_type,
  quantity_delta,
  stock_after,
  note,
  created_by,
  created_at
)
VALUES
  (
    '50000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000010',
    '30000000-0000-4000-8000-000000000001',
    'SALE',
    -1,
    17,
    'Demo sale DEMO-0001',
    '00000000-0000-4000-8000-000000000002',
    NOW() - INTERVAL '1 day'
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000012',
    '30000000-0000-4000-8000-000000000001',
    'SALE',
    -2,
    38,
    'Demo sale DEMO-0001',
    '00000000-0000-4000-8000-000000000002',
    NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

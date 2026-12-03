INSERT INTO business_settings (
    setting_key,
    setting_value,
    description
) VALUES
(
    'commerce.currency',
    '"SGD"',
    'Default transaction currency'
),
(
    'commerce.timezone',
    '"Asia/Singapore"',
    'Business operating timezone'
),
(
    'fulfilment.minimum_lead_days',
    '2',
    'Minimum made-to-order preparation lead time'
),
(
    'fulfilment.delivery_fee_minor_units',
    '1000',
    'Standard delivery fee in Singapore cents'
),
(
    'commerce.maximum_item_quantity',
    '10',
    'Maximum quantity per order line'
);

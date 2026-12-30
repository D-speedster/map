-- Export name: scheduled_subscriptions.csv | Future subscription periods for review.
SELECT
    cp.id AS source_id,
    cp.client_id AS customer_source_id,
    cp.plan_id AS source_plan_id,
    p.name AS plan_name,
    cp.from_date AS start_date,
    cp.to_date AS end_date,
    'scheduled'::text AS status,
    NULL::text AS notes
FROM public.client_plan cp
JOIN public.clients c ON c.id = cp.client_id
JOIN public.plans p ON p.id = cp.plan_id
WHERE cp.is_paid IS TRUE
  AND cp.from_date > NOW()
ORDER BY cp.client_id, cp.from_date, cp.id;

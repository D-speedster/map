SELECT
    p.id AS source_id,
    p.name AS plan_name,
    p.cost_per_month AS monthly_price_toman,
    p.request_per_day,
    p.is_disabled
FROM public.plans p
WHERE p.deleted_at IS NULL
  AND p.is_disabled IS NOT TRUE
ORDER BY p.id;

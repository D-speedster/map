-- Export name: current_plans.csv | Full snapshot | Production | READ ONLY
-- Treat clients.plan_id + clients.to_date as the SOURCE's current recorded state.
-- current_start_date is null when no matching active subscription exists (do not fabricate).
SELECT
    c.id AS customer_source_id,
    c.name AS customer_name,
    c.plan_id AS current_plan_id,
    p.name AS current_plan_name,
    cp.from_date AS current_start_date,
    c.to_date AS current_end_date,
    CASE
        WHEN c.is_disabled IS TRUE OR c.deleted_at IS NOT NULL
          OR u.is_disabled IS TRUE OR u.deleted_at IS NOT NULL THEN 'disabled'
        WHEN c.to_date <= NOW() THEN 'expired'
        ELSE 'active'
    END AS current_status
FROM public.clients c
LEFT JOIN public.users u ON u.id = c.user_id
LEFT JOIN public.plans p ON p.id = c.plan_id
LEFT JOIN LATERAL (
    SELECT cp.from_date
    FROM public.client_plan cp
    WHERE cp.client_id = c.id
      AND cp.plan_id = c.plan_id
      AND cp.is_paid IS TRUE
      AND cp.from_date <= NOW()
      AND cp.to_date > NOW()
    ORDER BY cp.from_date DESC, cp.id DESC LIMIT 1
) cp ON TRUE
ORDER BY c.id;

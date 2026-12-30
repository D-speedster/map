-- Export name: subscriptions.csv | Full snapshot | Production | READ ONLY
-- Historical + current started and paid-flagged periods; future periods are in 05_scheduled_subscriptions.sql.
-- 'paid' here is source-system subscription flag, NOT confirmation of bank payment.
WITH ordered_periods AS (
    SELECT cp.id, cp.client_id, cp.plan_id, cp.from_date, cp.to_date,
           p.name AS plan_name,
           LEAD(cp.from_date) OVER (
               PARTITION BY cp.client_id
               ORDER BY cp.from_date, cp.id
           ) AS following_start
    FROM public.client_plan cp
    JOIN public.clients c ON c.id = cp.client_id
    JOIN public.plans p ON p.id = cp.plan_id
    WHERE cp.is_paid IS TRUE
      AND cp.from_date <= NOW()
), scoped AS (
    -- Only the last row at a given timestamp can see a later start.
    -- Share that start across ties, ignoring equal timestamps even at the end.
    SELECT o.*,
           MAX(CASE WHEN o.following_start > o.from_date THEN o.following_start END)
               OVER (PARTITION BY o.client_id, o.from_date) AS next_start
    FROM ordered_periods o
)
SELECT
    s.id AS source_id,
    s.client_id AS customer_source_id,
    s.plan_id AS source_plan_id,
    s.plan_name,
    s.from_date AS start_date,
    s.to_date AS end_date,
    CASE
        WHEN s.next_start < s.to_date THEN 'superseded'
        WHEN s.to_date <= NOW() THEN 'expired'
        ELSE 'active'
    END AS status,
    NULL::text AS notes
FROM scoped s
ORDER BY s.client_id, s.from_date, s.id;

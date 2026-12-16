-- QA summary; run on the SAME database/snapshot as exports. No writes.
WITH legal_clients AS (
 SELECT c.id, c.plan_id, c.to_date, c.deleted_at, c.is_disabled,
        u.deleted_at AS user_deleted_at, u.is_disabled AS user_disabled
 FROM public.clients c JOIN public.users u ON u.id = c.user_id
 WHERE u.account_type = 'legal'
), paid_subscriptions AS (
 SELECT cp.id, cp.client_id, cp.plan_id, cp.from_date, cp.to_date
 FROM public.client_plan cp JOIN legal_clients c ON c.id = cp.client_id
 WHERE cp.is_paid IS TRUE
)
SELECT
 CURRENT_TIMESTAMP AS extraction_time,
 CURRENT_SETTING('TimeZone') AS db_session_timezone,
 (SELECT COUNT(*) FROM legal_clients) AS customers_count,
 (SELECT COUNT(*) FROM legal_clients WHERE deleted_at IS NOT NULL OR is_disabled IS TRUE OR user_deleted_at IS NOT NULL OR user_disabled IS TRUE) AS archived_customers_count,
 (SELECT COUNT(*) FROM public.plans WHERE deleted_at IS NULL AND is_disabled IS NOT TRUE) AS plans_count,
 (SELECT COUNT(*) FROM paid_subscriptions WHERE from_date <= NOW()) AS subscriptions_count,
 (SELECT COUNT(*) FROM paid_subscriptions WHERE from_date > NOW()) AS scheduled_subscriptions_count,
 (SELECT COUNT(*) FROM legal_clients WHERE to_date <= NOW()) AS clients_with_expired_to_date,
 (SELECT COUNT(*) FROM legal_clients c WHERE NOT EXISTS (
     SELECT 1 FROM paid_subscriptions s
     WHERE s.client_id = c.id AND s.plan_id = c.plan_id AND s.from_date <= NOW() AND s.to_date > NOW()
 )) AS clients_without_matching_active_period,
 (SELECT COUNT(*) FROM paid_subscriptions s LEFT JOIN public.plans p ON p.id=s.plan_id WHERE p.id IS NULL) AS missing_plan_definitions;

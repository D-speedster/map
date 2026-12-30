-- QA summary; run on the SAME database/snapshot as exports. No writes.
WITH all_clients AS (
 SELECT u.id AS owner_id, c.id, c.plan_id, c.to_date, c.deleted_at, c.is_disabled,
        u.deleted_at AS user_deleted_at, u.is_disabled AS user_disabled
 FROM public.clients c FULL JOIN public.users u ON u.id = c.user_id
), paid_subscriptions AS (
 SELECT cp.id, cp.client_id, cp.plan_id, cp.from_date, cp.to_date
 FROM public.client_plan cp JOIN all_clients c ON c.id = cp.client_id
 WHERE cp.is_paid IS TRUE
)
SELECT
 CURRENT_TIMESTAMP AS extraction_time,
 CURRENT_SETTING('TimeZone') AS db_session_timezone,
 (SELECT COUNT(*) FROM all_clients) AS customers_count,
 (SELECT COUNT(DISTINCT owner_id) FROM all_clients) AS users_count,
 (SELECT COUNT(id) FROM all_clients) AS projects_count,
 (SELECT COUNT(*) FROM all_clients WHERE id IS NULL) AS users_without_projects,
 (SELECT COUNT(*) FROM all_clients WHERE deleted_at IS NOT NULL OR is_disabled IS TRUE OR user_deleted_at IS NOT NULL OR user_disabled IS TRUE) AS archived_customers_count,
 (SELECT COUNT(*) FROM public.plans WHERE deleted_at IS NULL AND is_disabled IS NOT TRUE) AS plans_count,
 (SELECT COUNT(*) FROM paid_subscriptions WHERE from_date <= NOW()) AS subscriptions_count,
 (SELECT COUNT(*) FROM paid_subscriptions WHERE from_date > NOW()) AS scheduled_subscriptions_count,
 (SELECT COUNT(*) FROM all_clients WHERE to_date <= NOW()) AS clients_with_expired_to_date,
 (SELECT COUNT(*) FROM all_clients c WHERE c.id IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM paid_subscriptions s
     WHERE s.client_id = c.id AND s.plan_id = c.plan_id AND s.from_date <= NOW() AND s.to_date > NOW()
 )) AS clients_without_matching_active_period,
 (SELECT COUNT(*) FROM paid_subscriptions s LEFT JOIN public.plans p ON p.id=s.plan_id WHERE p.id IS NULL) AS missing_plan_definitions;

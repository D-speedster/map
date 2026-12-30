-- customers.csv | One row per project plus users without projects.
SELECT
    COALESCE(c.id::text, 'user:' || u.id::text) AS source_id,
    u.id AS user_source_id,
    u.account_type AS account_type,
    COALESCE(NULLIF(BTRIM(c.name), ''), NULLIF(BTRIM(u.company), ''),
             CASE WHEN c.id IS NULL THEN 'کاربر ' || u.id::text ELSE 'پروژه ' || c.id::text END) AS name,
    c.id AS project_code,
    NULLIF(CONCAT_WS(' | ', NULLIF(BTRIM(c.company), ''), NULLIF(BTRIM(u.company), '')), '') AS description,
    c.created_at AS created_at,
    CASE WHEN c.deleted_at IS NOT NULL OR c.is_disabled IS TRUE
              OR u.deleted_at IS NOT NULL OR u.is_disabled IS TRUE
         THEN 1 ELSE 0 END AS is_archived
FROM public.clients c FULL JOIN public.users u ON u.id = c.user_id
ORDER BY c.id, u.id;

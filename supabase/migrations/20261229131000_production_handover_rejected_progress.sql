CREATE OR REPLACE VIEW private.production_jobs AS
 SELECT o.id::text AS job,
    o.order_reference AS code,
    i.id AS ref,
    i.assigned_user_id,
    concat(o.order_reference, ' · ', COALESCE(NULLIF(i.product_desc, ''::text), i.product), ' × ', i.quantity) AS title,
        CASE
            WHEN (i.production_stage = ANY (ARRAY['ready'::text, 'completed'::text])) OR o.status = 'completed'::text THEN 'DONE'::text
            WHEN i.production_stage = 'qc'::text THEN 'FOR_REVIEW'::text
            WHEN i.production_started_at IS NOT NULL THEN 'IN_PROGRESS'::text
            ELSE 'TO_DO'::text
        END AS status,
    i.qc_completed_at AS completed_at,
    i.due_date AS due,
        CASE
            WHEN TRIM(BOTH FROM i.quantity) ~* '^[0-9]{1,8}( *(pcs?|pieces?))?( *[(].*[)])?$'::text THEN "substring"(TRIM(BOTH FROM i.quantity), '^[0-9]+'::text)::integer
            ELSE NULL::integer
        END AS qty,
    i.production_stage AS stage,
    h.seq,
    CASE WHEN h.decision IN ('decline','cancel') THEN COALESCE((SELECT p2.pieces FROM private.production_transfers p2 WHERE p2.job = o.id::text AND p2.decision = 'accept' ORDER BY p2.seq DESC LIMIT 1),0) ELSE h.pieces END AS pieces,
    h.recipient,
    h.decision,
    h.note,
    h.requested,
    h.decided
   FROM public.orders o
     JOIN public.ops_inquiries i ON i.id = o.source_inquiry_id
     LEFT JOIN LATERAL ( SELECT p.seq,
            p.job,
            p.sender,
            p.recipient,
            p.pieces,
            p.note,
            p.requested,
            p.decision,
            p.decided
           FROM private.production_transfers p
          WHERE p.job = o.id::text
          ORDER BY p.seq DESC
         LIMIT 1) h ON true
  WHERE (o.status = ANY (ARRAY['released'::text, 'completed'::text])) AND (lower(COALESCE(i.status, ''::text)) <> ALL (ARRAY['lost'::text, 'cancelled'::text, 'canceled'::text]));

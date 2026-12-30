# TRRY consolidated staging release candidate

Not a production release. Combines the four Dec 29 Admin staging branches on the verified live main base. Source overlaps were merged; the latest sales/API audit implementations of adminOverview and adminUsers were retained because they include capability enforcement and branch-safe reporting.

Database migrations use verified staging ledger timestamps to avoid duplicate version 20261229131000. The native invoice repair is archived under supabase/staging-only because production already contains private.invoice_collections and customer-release guards. Do not run that staging-only CREATE TABLE script in production. Prepare and test an additive production migration for any remaining invoice-function differences; confirm POS 14-item intake and production 70% deposit, QC, pickup, collections and employee access end to end. No production database or records were changed.

Release gates: consolidated preview build, signed-in POS + Admin regression, schema compatibility and review of 70% deposit, actual costs, collections, sales discrepancies, and rollback. Do not promote staging environment artifacts to production.

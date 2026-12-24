# Product context

Owner: Fauzan Pradana Linggih. Product: TAVORA, a restaurant operating system for Indonesia. Beta 0.1 RC114 is the latest saved checkpoint; feature freeze EA300. The local web pilot is cash-first and synthetic only. The broader vision includes quick-service, full-service, cafés, multi-outlet and multi-tenant operations, a web back office and POS, React Native Android/iOS, offline-first and customer web self-order.

## Product scope (requirements, not completion claims)

- Tenant/outlet, user/admin, staff, role permissions, device/session management, audit.
- Waiter/cashier tables, orders, dine-in/takeaway, table moves, split/merge bills, kitchen queues/KDS, customer ordering.
- Catalog categories, variants/modifiers, promotions, membership, vouchers, configurable tax/service charge.
- Cash/mixed tender, settlement, receipts/reprints, supervisor refund/void, opening float, cash-in/out, handover, variance and finance journal/reconciliation.
- Inventory, ingredients, recipes/COGS, allocations, receiving, supplier returns/payables, procurement, stocktake and transfers/approval.
- Owner/manager administration, dashboards and financial/inventory/operational reports.
- Offline authorization, scoped device permits, durable outbox, signed evidence, recovery, consistency and reconciliation. Android/iOS native and real hardware still have gates.
- Production PostgreSQL/RLS and payment provider controls are not certified by local lab tests.

Original PRD acceptance definitions: rc114/app/docs/prd-baseline/requirements.json and qa_cases.json. The earlier PRD envisioned P0 cash-first; P1 kitchen board/recipes/provider payments/multi-outlet reporting/commercial controls; P2 expansion. No assumption of integrated card payments, payroll, full statutory accounting or delivery certification. District-specific tax/legal/privacy/provider obligations require later professional verification; don't hardcode arbitrary law.

## User preferences
Premium and polished role-specific UI, not generic templates. Favor fast cashier/waiter interactions, mobile customer menu, clean typography, spacing, accessible status labels and readable touch targets (aim 44pt iOS / 48dp Android). Avoid cosmetic churn. Owner likes batched autonomous iterations and automated QA first. Manual QA may be deferred but not claimed complete. Current work is from a phone/cloud; provide low-friction, portable files and clear checkpoints. Static demo is separate from the full-stack source; never substitute LocalStorage demo for financial persistence.

## History
DEV 0.02 planning → DEV 0.90.x operational/offline/native integration → Web Early Access → EA290 stabilization → EA300 freeze → EA301–306 acceptance/stabilization → EA307–312 packaging/pilot → FIX1 targeted QA → RC96 local beta candidate → RC102 release audit → RC108 preflight/evidence tooling → RC114 unified QA handoff. Source remains RC96 baseline per RC114 release review; verify manifests before any modification. Historical docs are retained within rc114/app/docs and rc114/release.

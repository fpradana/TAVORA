# Architecture — verified repository inventory

The distribution under rc114 is immutable for baseline verification. The application under rc114/app is a Node ES-module npm workspace (package name tavora, version 0.0.9027; product release is Beta 0.1 RC114). package.json declares Node >=22.13.0 <23. It exposes core test/typecheck scripts, API, backoffice, mobile and various lab runtimes.

- apps/api: API and Prisma schema/migrations; production PostgreSQL/RLS remains a gate.
- apps/backoffice: web backoffice source.
- apps/mobile: native React Native/Expo source, plugins and modules; native runtime needs physical acceptance.
- apps/unified-lab: unified local operational runtime and menu media.
- apps/local-hub, integration-lab, ops-lab, owner-lab, saas-lab, hardware-lab: operational and integration surfaces; neither their existence nor local tests prove production readiness.
- packages/domain, ui, poc-core, auth-core, sync-core, catalog-core: shared logic.
- tests, scripts, docs, baseline: existing code and historic evidence.
- rc114/qa: RC suite scripts, browser checks, manifests, launch/evidence tooling. rc114/release: checkpoint reviews.

Do not force an architectural migration. Audit actual business paths and schemas first. This project uses Node/SQLite local synthetic QA and a longer-term production authority; do not infer that offline/mobile or PostgreSQL/RLS are production-ready from source presence alone. No real customer data is included intentionally. The original package includes historical synthetic QA artifacts; do not export newly generated raw profiles and logs without inspection.

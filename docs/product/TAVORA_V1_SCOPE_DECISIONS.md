# TAVORA V1 — Scope Decisions (Planning Freeze Proposal)

**Status:** DECIDED for engineering planning under delegated project-lead authority; commercial/legal policy sign-off remains mandatory.  
**Date:** 2026-12-28  
**Authority:** `TAVORA_V1_PRODUCT_CHARTER.md`, `ADR-001-LOCAL-FIRST-SINGLE-AUTHORITY.md`, canonical PRD and QA baseline.  
**Important:** These decisions define a proposed initial pilot scope. They do not waive canonical requirements or authorize production release.

## Decisions

| ID | Decision | V1 choice | Rationale / control |
|---|---|---|---|
| V1-D01 | Production authority | One Local Hub per restaurant outlet; SQLite inside the hub process; no competing database writer | Reuses the fuller local operational domain and supports same-outlet LAN/offline operations. Production runtime must be built separately from synthetic beta and demo POC. |
| V1-D02 | Client platforms | Web + Android are required. iOS is deferred from initial commercial pilot. | Concentrates physical acceptance and support on the Android terminal path. Keep iOS source buildable where practical, but do not block V1 on iOS UAT. |
| V1-D03 | Initial payment methods | Cash is the fully supported offline tender. Support controlled split/partial cash settlement. External tender can be recorded only as a separately identified, human-confirmed payment with reference and audit; never infer success from a client flag or screenshot. Real PSP/QRIS API integration is deferred. | Retains practical QRIS/manual-terminal operations without falsely claiming a provider integration. External payment confirmation and reconciliation rules must be signed off by owner/accountant before live use. If that policy cannot be approved, disable external tender and run cash-only pilot. |
| V1-D04 | Tax and service charge | Configurable per outlet and effective-dated; no hard-coded national PBJT/PB1/service rate. Live outlet activation requires owner/accountant-approved profile, calculation and rounding policy. | Indonesian local tax/service treatment varies and must not be guessed. |
| V1-D05 | Inventory | Include minimum integrated ingredient/recipe stock control in V1: recipe consumption, stock movement, waste/cancellation linkage, stock count and clear negative-stock policy. Advanced procurement automation and production costing can be deferred. | Inventory that is disconnected from actual sales creates misleading stock numbers. Keep the minimum launch model operationally coherent. |
| V1-D06 | Commercial pilot size | One business / one outlet / one Local Hub deployment for initial pilot. Multi-outlet central management and SaaS billing deferred. | Reduces distributed consistency and onboarding complexity while validating restaurant operations. |
| V1-D07 | Kitchen operations | Digital KDS workflow is required. Physical kitchen printer is optional if the pilot outlet accepts KDS-only workflow; any printer path that is offered must pass real-device tests. | KDS is part of the restaurant service lifecycle; avoid making unsupported hardware a universal blocker. |
| V1-D08 | Receipt printing | At least one supported physical receipt printer must pass pilot hardware acceptance before a pilot that promises printed receipts. Printer failure must never reverse or duplicate payment. | Physical receipt delivery is part of the cashier experience and must be verified beyond a simulator. |
| V1-D09 | Deployment exposure | Local trusted network only for initial pilot; no public internet exposure or remote admin until a separate security design and independent review. | Current synthetic beta and Local Hub POC are not production network boundaries. |
| V1-D10 | Launch evidence | Formal cases, UAT, physical hardware and security/accounting sign-offs remain separate evidence gates. No automated test count substitutes for these. | Prevents a false production-ready claim. |

## Scope mapping

### Required V1 candidate
- Baseline P0 requirements, subject to exact formal acceptance.
- KDS-001..003 as operational launch-critical (baseline P1).
- INV-001..006 minimum integrated inventory controls (baseline P1).
- Android acceptance for the chosen device matrix.
- Local Hub identity/security, backup/restore and recovery requirements from ADR-001.

### Deferred from initial commercial pilot
- iOS physical acceptance.
- Real PSP/QRIS provider integration and automated provider reconciliation (PAY-005..006).
- Reservations (TAB-004), unless the pilot customer requires them.
- Advanced menu analytics/export (RPT-003..004) where not needed for daily operation.
- Full procurement automation (PROC-001..004), production batch enhancements (PROD-001), CRM/loyalty (CRM-001..002), public QR self-order (WEB-001), real delivery integrations (WEB-002), SaaS billing/platform administration (SAAS-001..002).
- Multi-outlet central authority and public cloud access.

Deferred requirements remain in the canonical PRD and formal acceptance inventory. They are not marked accepted or deleted; they must be explicitly out of the initial pilot release scope.

## Commercial and accounting safeguards

1. No default Indonesian tax/service-charge rate is asserted by software.
2. The outlet cannot be activated for live sales until its tax/service profile and rounding rules are approved.
3. Cash drawer expected balance, sales revenue, refunds, cash movements and non-cash tender clearing remain separate accounting concepts.
4. Manual external tender entry must capture tender type, amount, reference, actor, timestamp and any required second-person review.
5. No manual action may fabricate a PSP confirmation or bank settlement.
6. Owner/accountant approval is required before using manual external-tender workflow in a live pilot.
7. If these conditions are not met, restrict pilot tender to cash.

## Freeze rule

These decisions are the default engineering scope for the next iterations. Change only through a recorded amendment with:
- the exact requirement IDs affected;
- commercial/user reason;
- accounting/security/operational impact;
- migration and regression impact;
- updated formal acceptance cases;
- explicit owner approval.

No implementation agent may silently broaden or narrow this scope.

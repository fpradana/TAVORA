"""DEV 0.90 desk review, not product acceptance execution. No auto-promoting tests."""
from pathlib import Path
import csv,json,collections
root=Path(__file__).resolve().parents[1]/'docs'
req=json.loads((root/'prd-baseline/requirements.json').read_text()); qa=json.loads((root/'prd-baseline/qa_cases.json').read_text())
# Explicit review for each requirement; partial = related source/test evidence, not passed acceptance.
notes='''AUTH-001|PARTIAL|auth-core enrollment/revocation|Signed configuration, native enrollment and PostgreSQL integration
AUTH-002|PARTIAL|offline-auth desktop signed PIN grant|Native secure storage and restart offline PIN
AUTH-003|PARTIAL|auth session and local queue engine|Native lock, logout, session recovery integration
ORG-001|PARTIAL|tenant/outlet defaults in auth-core|Editable business settings, timezone validation and UX
ORG-002|PARTIAL|SaaS outlet query and unified afterOutlet|Live owner UI and outlet switching
ORG-003|PARTIAL|auth outlet creation and quota|Archive/restore lifecycle and history UI
ORG-004|PARTIAL|auth revocation tests|Native offline expiry and admin UI
ORG-005|PARTIAL|fixed role capability enforcement|Role editor and configurable permission grants
ORG-006|PARTIAL|device revocation tests|Native sync revocation and device key binding
CAT-001|PARTIAL|catalog-core, mobile source, owner DOM|Live native/browser default fetch
CAT-002|PARTIAL|versioned catalog and owner editor|Full master data workflow and native history
CAT-003|PARTIAL|catalog category validator|Complete category editor and native/owner acceptance
CAT-004|PARTIAL|quote validation and catalog version|Complete variant/modifier UI and integrated offline validation
CAT-005|PARTIAL|catalog quote and frozen snapshot|Native cache refresh, historical source and sync
CAT-006|PARTIAL|integer quote and financial journal|Production tax policy and configurable profile acceptance
CAT-007|PARTIAL|catalog CSV parser and atomic save|Row-level report, UI, repeated submission workflow
POS-001|PARTIAL|local SQLite engine and mobile source|Native app restart, offline cache, actual cashier UI
POS-002|PARTIAL|CAS draft and mobile routes|Native deep-link restore, local/shared integration
POS-003|PARTIAL|hold/recall local SQLite|App kill/restart and access acceptance
POS-004|PARTIAL|advanced POS approval and shared vouchers|Native supervisor approval and shared discretionary discounts
POS-005|PARTIAL|advanced local split|Shared split, native UI and allocation/refund
POS-006|PARTIAL|advanced local merge|Shared merge, native UI, rounding acceptance
POS-007|PARTIAL|shared full void and cancellation ticket|Partial item cancellation, re-fire and native integration
TAB-001|PARTIAL|local table binding and shared orders|Actual shared floor map and native status UI
TAB-002|PARTIAL|catalog areas/tables|Interactive floor plan editor, preview and persistence
TAB-003|PARTIAL|local assign/move and shared exclusive accept|Shared move and physical multi-device concurrency
TAB-004|MISSING|No reservation engine|Reservation scheduling and overlap policy
PAY-001|PARTIAL|local cash engine; unified cash settlement|Native checkout, shared/local financial sync and outbox
PAY-002|PARTIAL|advanced local partial/mixed|Shared and native partial/mixed payment
PAY-003|PARTIAL|receipt formatter and print queue|Automatic receipt enqueue and physical printer acceptance
PAY-004|PARTIAL|advanced local refund and approval|Shared refund/reversal, tax allocation and native UI
PAY-005|PARTIAL|separate synthetic payment lab|Provider integration, real verification and unified payment
PAY-006|PARTIAL|simulated digital review list|Provider reconciliation, payout and review resolution
SHIFT-001|PARTIAL|local shift engine|Native shift open and shared settlement reconciliation
SHIFT-002|PARTIAL|local cash moves|Native shift operations and treasury integration
SHIFT-003|PARTIAL|local close variance|Native UI, unsynced completeness and shared close
SHIFT-004|PARTIAL|local report engine|Integrated shift history, unresolved shifts and GL
PRT-001|PARTIAL|TCP loopback printer worker|Physical device settings/discovery and test feedback UI
PRT-002|PARTIAL|persistent kitchen print queue|Physical printer, worker recovery and receipt queue
SYN-001|PARTIAL|signed legacy cash sync simulator|Native dispatch/pull, status and PostgreSQL sync
SYN-002|PARTIAL|journal quarantine and semantic replay|Production conflict resolution and admin workflow
HUB-001|PARTIAL|single authority SQLite and legacy hub lab|Authenticated physical LAN, WAN partition and fencing
KDS-001|PARTIAL|kitchen ticket dispatch and KDS source|Native KDS and physical LAN delivery
KDS-002|PARTIAL|kitchen version and cancellation|Waste workflow and partial cancellation UI
KDS-003|PARTIAL|category station routing|Station ACL and configuration warnings UI
INV-001|PARTIAL|stock ledger, unified inventory API|Live UI and native/production ledger reconciliation
INV-002|PARTIAL|integer unit conversion and owner form|Full ingredient lifecycle and actual browser acceptance
INV-003|PARTIAL|frozen recipes and kitchen consumption|Direct POS consumption and complete modifier recipe UI
INV-004|PARTIAL|immutable inventory movements|Integrated production and live browser tests
INV-005|PARTIAL|consumption not restored on void; waste adjustment|Waste classification tied to cancelled item and reporting
INV-006|PARTIAL|atomic opname approval|Blind count/recount, live UI, production concurrency
RPT-001|PARTIAL|shared finance report and legacy local report|Unified local/shared ledger and completeness/period reporting
RPT-002|PARTIAL|local shift report and shared remittance|Unified cash drawer/treasury/shift reporting
RPT-003|PARTIAL|moving-average inventory and provisional result|Full cost/recipe coverage and period reports
RPT-004|PARTIAL|owner CSV export DOM test|Server-side complete export, XLSX and expiring links
AUD-001|PARTIAL|auth and command audit journals|Unified searchable audit UI, redaction and export
PROC-001|PARTIAL|catalog supplier master|Supplier editor and duplicate code lifecycle
PROC-002|PARTIAL|strict purchase approval; unified API|Live browser workflow and production approval
PROC-003|PARTIAL|idempotent goods receiving|Live multi-line receiving UI and production API
PROC-004|PARTIAL|two-stage transfer and valuation|Partial/lost shipment handling, live UI and migration
PROD-001|MISSING|No production batch/yield engine|Batch production and yield/cost ledger
CRM-001|PARTIAL|pseudonymous membership and deactivation|Consent/retention/export lifecycle and native privacy
CRM-002|PARTIAL|loyalty earning and voucher redemption|Point redemption, refund and reversal
WEB-001|MISSING|No QR menu/self-order workflow|Token lifecycle, public menu and secure order admission
WEB-002|MISSING|No delivery integration|Provider event verification, SKU mapping and review
SAAS-001|PARTIAL|unified new waiter admission and provisioning limits|All feature entitlements, grace policy and billing
SAAS-002|PARTIAL|unified SaaS tenant isolation HTTP tests|Operator identities/RBAC/MFA, PostgreSQL RLS and UI'''
lookup={}
for line in notes.splitlines():
 k,state,evidence,gap=line.split('|');lookup[k]=(state,evidence,gap)
assert set(lookup)=={r['id'] for r in req} and len(req)==67 and len(qa)==186
rows=[dict(requirement_id=r['id'],priority=r['priority'],screen=r['screen'],implementation_review=lookup[r['id']][0],related_source_or_lab_evidence=lookup[r['id']][1],remaining_gate=lookup[r['id']][2],product_acceptance='NOT_RUN') for r in req]
with (root/'REQUIREMENT_AUDIT_090.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
with (root/'ACCEPTANCE_TRACEABILITY.csv').open(encoding='utf-8-sig') as f: prior={r['case_id']:r for r in csv.DictReader(f)}
assert set(prior)=={x['id'] for x in qa}
rows=[]
for x in qa:
 r=prior[x['id']];assert r['acceptance_status']=='NOT_RUN';r.update(review_090='; '.join(f'{i}: {lookup[i][0]}' for i in x['req']),related_module_evidence_090='; '.join(f'{i}: {lookup[i][1]}' for i in x['req']),remaining_specific_gate_090='; '.join(f'{i}: {lookup[i][2]}' for i in x['req']));rows.append(r)
with (root/'ACCEPTANCE_AUDIT_090.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
summary={'scope':'Desk review of baseline requirements and related source/lab evidence; no product acceptance executed','requirements':dict(collections.Counter(v[0] for v in lookup.values())),'priority_breakdown':{p:dict(collections.Counter(lookup[r['id']][0] for r in req if r['priority']==p)) for p in ['P0','P1','P2']},'acceptance':{'total':len(qa),'not_run':len(qa),'passed':0}}
(root/'READINESS_AUDIT_090.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))

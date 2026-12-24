"""Reproducible desk audit of the unchanged DEV 0.90.27 runtime. No acceptance promotion."""
import csv,json,re,collections,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]; docs=root/'docs'
req=json.loads((docs/'prd-baseline/requirements.json').read_text()); qa=json.loads((docs/'prd-baseline/qa_cases.json').read_text())
# Each entry: requirement, runtime scope, representative source, related test file(s), unresolved product gap.
# Test files are related evidence, not an exact case execution. Runtime scope is the best available implementation, not parity.
notes='''AUTH-001|UNIFIED_PARTIAL|apps/unified-lab/admin.mjs|admin-controls|Native self-enrollment and signed configuration; production identity
AUTH-002|NATIVE_SOURCE|apps/mobile/src/offline-lease.ts|offline-lease,native-offline-access|Actual SecureStore, expiry/restart, trusted issuer and time rollback
AUTH-003|NATIVE_SOURCE|apps/mobile/src/auth.ts|auth,native-offline-access|Idle lock, user switch and durable pending sales on real device
ORG-001|LAB_ONLY|packages/auth-core/index.js|auth|Editable company/timezone, version and currency lock
ORG-002|UNIFIED_PARTIAL|apps/saas-lab/service.mjs|saas,unified|Owner outlet list, switching and pagination
ORG-003|UNIFIED_PARTIAL|apps/saas-lab/service.mjs|saas|Outlet editor, archive and restore lifecycle
ORG-004|UNIFIED_PARTIAL|apps/unified-lab/admin.mjs|admin-controls|User disable/reset, membership revisions, actual role sessions
ORG-005|LAB_ONLY|packages/auth-core/index.js|auth,admin-controls|Configurable role editor, permission matrix and escalation tests
ORG-006|UNIFIED_PARTIAL|apps/unified-lab/admin.mjs|admin-controls|Revocation with client-local outstanding sales; credential rotation
CAT-001|NATIVE_SOURCE|apps/mobile/app/unified/waiter.tsx|catalog,native-commerce|Native first load, large catalog and offline cache usability
CAT-002|UNIFIED_PARTIAL|apps/owner-lab/app.js|catalog,owner-web|Full SKU lifecycle, archive and edit history
CAT-003|UNIFIED_PARTIAL|apps/owner-lab/app.js|catalog,owner-web|Category parent/reassignment/archive workflow
CAT-004|NATIVE_SOURCE|apps/mobile/src/unified-commerce.ts|native-commerce,catalog|Complete option editor and offline modifier/variant device validation
CAT-005|NATIVE_SOURCE|apps/mobile/src/unified-commerce.ts|native-commerce,waiter-draft|Real stale catalog and historical price device scenarios
CAT-006|LAB_ONLY|packages/catalog-core/service.js|catalog,financial-hardening|Editable tax/service profiles, local policy validation
CAT-007|LAB_ONLY|packages/catalog-core/index.js|catalog|Staged import UI, row errors and idempotent accepted batch
POS-001|NATIVE_SOURCE|apps/mobile/app/unified/cashier.tsx|native-unified,native-commerce|Native cold start, offline cashier and end-to-end device workflow
POS-002|NATIVE_SOURCE|apps/mobile/app/unified/order/[id].tsx|native-commerce,native-receipt-void|Deep link and recovery on device, shared/local authority
POS-003|NATIVE_SOURCE|apps/mobile/src/waiter-draft.ts|waiter-draft,pos|Durable waiter draft source only; cashier drafts, shared hold/recall
POS-004|NATIVE_SOURCE|apps/mobile/src/unified-commerce.ts|native-commerce,promotion|Shared discretionary approval and discount allocation; offline parity
POS-005|LAB_ONLY|packages/poc-core/advanced.js|advanced,financial-hardening|Unified split, authority, allocation and device UI
POS-006|LAB_ONLY|packages/poc-core/advanced.js|advanced,financial-hardening|Unified merge, authority and device UI
POS-007|NATIVE_SOURCE|apps/mobile/app/unified/supervisor.tsx|native-receipt-void,kitchen-completion|Partial line void, waste policy and kitchen delta; actual supervisor device
TAB-001|NATIVE_SOURCE|apps/mobile/app/(cashier)/pos/tables/index.tsx|tables,shared-authority|Shared floor map, live authority and disconnected read-only state
TAB-002|UNIFIED_PARTIAL|apps/owner-lab/app.js|catalog,owner-web|Interactive floor plan, editing and occupied archive guard acceptance
TAB-003|LAB_ONLY|packages/poc-core/tables.js|tables,shared-authority|Atomic shared table move/merge and concurrent devices
TAB-004|MISSING|NONE||Reservation scheduling, overlap, privacy and audit
PAY-001|NATIVE_SOURCE|apps/mobile/app/unified/order/[id].tsx|native-commerce,offline-ledger|Actual cash checkout and native offline settlement; no shared offline checkout
PAY-002|LAB_ONLY|apps/integration-lab/payment.mjs|payment,advanced|Mixed tender only separate Payment Lab; unified partial/mixed settlement and UI
PAY-003|NATIVE_SOURCE|apps/mobile/src/unified-receipt.ts|native-receipt-void,hardware|Immutable receipt/share source; physical receipt jobs and reprint
PAY-004|UNIFIED_PARTIAL|apps/integration-lab/refunds.mjs|cash-refund|Treasury cash only after remittance; active drawer, offline/mixed/voucher, native UI and stock policy
PAY-005|LAB_ONLY|apps/integration-lab/payment.mjs|payment|Unified signed provider, real QRIS, verified capture and UI
PAY-006|LAB_ONLY|apps/integration-lab/payment-state.mjs|payment|Provider statement reconciliation, payout and unresolved capture handling
SHIFT-001|NATIVE_SOURCE|apps/mobile/app/offline/shift.tsx|offline-shift,shift-controls|Actual native shift start and opening float
SHIFT-002|LAB_ONLY|packages/poc-core/pos.js|pos,shift-controls|Unified cash-in/out ledger and native workflow
SHIFT-003|NATIVE_SOURCE|apps/mobile/app/unified/shifts.tsx|offline-shift,handover|Device close, pending sale completeness and variance handover
SHIFT-004|UNIFIED_PARTIAL|apps/owner-lab/app.js|handover,shift-controls|Complete period history and native views
PRT-001|LAB_ONLY|apps/hardware-lab/worker.mjs|hardware|Native discovery/pairing, settings and actual test print
PRT-002|UNIFIED_PARTIAL|apps/integration-lab/print-queue.mjs|hardware,kitchen-completion|Physical receipt job, uncertain delivery and printer recovery
SYN-001|NATIVE_SOURCE|apps/mobile/src/offline.ts|native-offline-adapter,offline-ledger|Expo SQLite, real restart/resume, OS lifecycle and reachability
SYN-002|UNIFIED_PARTIAL|apps/unified-lab/recovery.mjs|offline-ledger,native-unified|Permanent rejected-paid correction, durable review and production conflict resolution
HUB-001|LAB_ONLY|apps/local-hub/server.mjs|shared-authority,sync|Physical LAN pairing, authority fencing and WAN partition tests
KDS-001|NATIVE_SOURCE|apps/mobile/src/workspace-poll.ts|workspace-poll,kitchen|Foreground polling, physical LAN and station scope acceptance
KDS-002|NATIVE_SOURCE|apps/mobile/app/unified/kitchen.tsx|workspace-poll,kitchen-completion|Partial ticket cancel/re-fire, waste and physical KDS
KDS-003|UNIFIED_PARTIAL|apps/integration-lab/kitchen.mjs|kitchen-completion|Station ACL, orphan warnings and configuration UI
INV-001|UNIFIED_PARTIAL|apps/unified-lab/offline-inventory.mjs|inventory,offline-inventory|Live browser and integrated stock completeness/production ledger
INV-002|UNIFIED_PARTIAL|apps/owner-lab/app.js|inventory,owner-web|Ingredient edit/archive lifecycle, live UI
INV-003|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory,offline-inventory|Complete modifier recipe editor, cost coverage and production batch
INV-004|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory-completion,offline-allocation|Production integrated movement and physical stock exceptions
INV-005|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory,kitchen-completion|Explicit cancellation/waste linkage and no double deduction
INV-006|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory-completion|Blind count, recount and live approval/concurrency
RPT-001|UNIFIED_PARTIAL|apps/integration-lab/finance.mjs|finance-completion,cash-refund|Business-date/period complete sales reports and reconciliation
RPT-002|UNIFIED_PARTIAL|apps/integration-lab/handover.mjs|handover,offline-shift|Complete drawer/treasury reports and variance treatment
RPT-003|UNIFIED_PARTIAL|apps/integration-lab/finance.mjs|inventory-completion,finance-completion|Period, cost snapshot coverage and refund treatment
RPT-004|UNIFIED_PARTIAL|apps/owner-lab/app.js|owner-web|Server-side complete authorized CSV/XLSX exports and large data
AUD-001|UNIFIED_PARTIAL|apps/unified-lab/admin.mjs|admin-controls|Search, pagination, durable tamper evidence and export
PROC-001|UNIFIED_PARTIAL|apps/owner-lab/app.js|catalog,owner-web|Supplier lifecycle and archive linked records
PROC-002|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory-completion|Live workflow and approval authorization
PROC-003|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory-completion,finance-completion|Live multiline receiving and accounting acceptance
PROC-004|UNIFIED_PARTIAL|apps/integration-lab/inventory.mjs|inventory-completion|Partial/lost shipment and production multi-outlet reconciliation
PROD-001|MISSING|NONE||Atomic production batch, yield, variance and cost ledger
CRM-001|UNIFIED_PARTIAL|apps/integration-lab/growth.mjs|growth,native-commerce|Consent, retention, dedup, export and native enrollment
CRM-002|NATIVE_SOURCE|apps/integration-lab/promotion.mjs|promotion,native-commerce|Points redemption/reversal, refund support and actual native quote
WEB-001|MISSING|NONE||Public QR table token and untrusted order admission
WEB-002|MISSING|NONE||Delivery provider signature, mapping and idempotent admission
SAAS-001|UNIFIED_PARTIAL|apps/saas-lab/service.mjs|saas,unified|All entitlements and grace, real billing and active shift safety
SAAS-002|UNIFIED_PARTIAL|apps/saas-lab/server.mjs|saas,unified|Operator MFA/RBAC, support grant, PostgreSQL/RLS and UI'''
lookup={}
for line in notes.splitlines():
 k,scope,src,ts,gap=line.split('|'); lookup[k]=(scope,src,ts,gap)
assert len(req)==67 and len(qa)==186 and set(lookup)=={r['id'] for r in req}
log=(docs/'QA_FULL_091.log').read_text(); passed=re.findall(r'^# pass (\d+)$',log,re.M); failed=re.findall(r'^# fail (\d+)$',log,re.M)
# Related test source names; do not equate file presence with pass or exact coverage.
def test_info(s):
 out=[]
 for n in filter(None,s.split(',')):
  p=root/'tests'/f'{n}.test.mjs'; assert p.is_file(),p
  out.append(str(p.relative_to(root)))
 return '; '.join(out)
def wave(r):
 k=r['id']; return 'W1 native/build/identity' if k.startswith(('AUTH','ORG','SYN','HUB')) else 'W2 integrated cash/operations' if k.startswith(('POS','TAB','PAY','SHIFT','PRT','KDS','CAT')) else 'W3 back office/stock/reporting' if k.startswith(('INV','RPT','AUD','PROC')) else 'W4 growth/extended scope'
rows=[]
for r in req:
 scope,src,ts,gap=lookup[r['id']]; assert src=='NONE' or (root/src).is_file(),src
 rows.append(dict(requirement_id=r['id'],priority=r['priority'],screen=r['screen'],prd_route=r['route'],roles=';'.join(r['roles']),fields=r['fields'],rules=r['rules'],expected=r['acceptance'],implementation_review='MISSING' if scope=='MISSING' else 'PARTIAL',runtime_scope=scope,representative_source=src,related_test_files=test_info(ts),remaining_gap=gap,wave=wave(r),product_acceptance='NOT_RUN'))
def write(name,rows):
 with (docs/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
write('REQUIREMENT_AUDIT_091.csv',rows); by={r['requirement_id']:r for r in rows}
case_rows=[]
for q in qa:
 rs=[by[k] for k in q['req']]; case_rows.append(dict(case_id=q['id'],requirement_ids=';'.join(q['req']),priority=';'.join(sorted({r['priority'] for r in rs})),kind=q['kind'],precondition=q['precondition'],action=q['action'],expected=q['expected'],status='NOT_RUN',runtime_scopes=';'.join(sorted({r['runtime_scope'] for r in rs})),related_source='; '.join(sorted({r['representative_source'] for r in rs})),related_tests='; '.join(sorted({r['related_test_files'] for r in rs if r['related_test_files']})),remaining_gate=' | '.join(r['requirement_id']+': '+r['remaining_gap'] for r in rs),execution_environment='Integrated target + device/physical/external environment when required',actual_result='',evidence_path=''))
write('ACCEPTANCE_AUDIT_091.csv',case_rows)
# Inventory concrete file-based screens and owner navigation declarations, not a route parity assertion.
routes=[]
for p in sorted((root/'apps/mobile/app').rglob('*.tsx')):
 if p.stem in ('_layout','+not-found'):continue
 parts=[x for x in p.relative_to(root/'apps/mobile/app').with_suffix('').parts if not x.startswith('(')]; parts=parts[:-1] if parts[-1]=='index' else parts
 routes.append(dict(surface='Expo source',route='/'+ '/'.join(parts),source=str(p.relative_to(root)),verification='STATIC_ONLY'))
for p in sorted((root/'apps/backoffice/app').rglob('page.tsx')):
 routes.append(dict(surface='Next source',route='/'+str(p.parent.relative_to(root/'apps/backoffice/app')).replace('.',''),source=str(p.relative_to(root)),verification='STATIC_ONLY'))
nav=(root/'apps/owner-lab/app.js').read_text().split('const nav=',1)[1].split(';',1)[0]
for group,route,label,roles in re.findall(r"\['([^']+)','([^']+)','([^']+)',([A-Z]+)\]",nav):
 routes.append(dict(surface='Owner lab nav',route='/owner'+(route if route!='/' else ''),source='apps/owner-lab/app.js',verification='DECLARED_NAV_ONLY; '+roles+'; '+label))
write('ROUTE_INVENTORY_091.csv',routes)
summary={'audit_version':'0.91','runtime_baseline':'0.90.27','requirements':len(rows),'by_review':dict(collections.Counter(r['implementation_review'] for r in rows)),'by_scope':dict(collections.Counter(r['runtime_scope'] for r in rows)),'priority_breakdown':{p:dict(collections.Counter(r['implementation_review'] for r in rows if r['priority']==p)) for p in ['P0','P1','P2']},'acceptance':{'total':len(case_rows),'not_run':len(case_rows),'passed':0,'by_kind':dict(collections.Counter(q['kind'] for q in qa))},'route_inventory':dict(collections.Counter(r['surface'] for r in routes)),'current_regression':{'pass':int(passed[-1]) if passed else None,'fail':int(failed[-1]) if failed else None},'release':'NO_GO','limitations':'Desk review representative source paths and related test files; no exact product scenario executed; no exhaustive line-by-line, runtime, security or UX audit.'}
(docs/'READINESS_AUDIT_091.json').write_text(json.dumps(summary,indent=2)+'\n'); print(json.dumps(summary,indent=2))

# EA290 — Supervisor health workspace and procurement reconciliation

Synthetic local closed pilot. Baseline EA284: all 2,721 source files matched.

## Supervisor workflow
1. Stop the server normally. Preserve a verified backup and use a disposable synthetic copy. Do not delete locks or sidecars.
2. From Windows CMD run `BACKUP_TAVORA.cmd health-check "C:\TavoraData\pilot-copy" > "C:\TavoraReports\health.json"` (create the ordinary report directory outside the data directory first). Exit 0 reports selected checks verified; exit 1 requires review. Do not confuse a nonzero exit with an empty file.
3. Restart normally, sign in as Owner or Manager, select **Ringkasan > Kesehatan operasional** (`/owner/health`), and choose the JSON file. Maximum 16 KiB. EA284 and EA290 count formats accepted. The report stays in browser memory, not uploaded or persisted. Import revalidates identity against the existing endpoint. Clearing or replacing the file removes the old result.
4. Compare source, outlet and timing manually. Reports are unsigned and do not encode verified time or outlet identity; a valid JSON format is not proof of authenticity, current operational health, or accounting correctness. No live database inspection endpoint, automatic repairs, or changes to posting.

## Procurement checks (read-only within existing cold snapshot)
- `PURCHASE_RECEIPT_MISMATCH`: compare PO totals, line quantities and status, recorded receipt quantities, unit, factor and unit costs. Cancellation does not erase received quantities.
- `SUPPLIER_RETURN_MISMATCH`: compare source receipt and order reference, return base quantity, original cost/credit and cumulative return bound.
- `TRANSFER_DOCUMENT_MISMATCH`: compare transfer document, status/version, quantity and stored valuation against dispatch/receipt movements for both outlets within the same tenant. A transfer in transit legitimately has only dispatch. This checks matching recorded movements, not a full independent destination ledger replay.
- `STOCK_COUNT_MISMATCH`: compare count document, version/status and expected delta with recorded movements; zero-delta applied counts need no movement. Pending/rejected counts must not post movements.

Preserve original records on a blocker, use existing journal/purchase/stock views on a safe copy, and escalate to the authorized reviewer. No automatic adjustment. No full purchase invoice lifecycle, physical stock count, cross-tenant audit, cryptographic attestation or security assessment. Current transfer inspection uses per-document queries and is not benchmarked against production-scale histories. Legacy records that lack source documentation may be blocked; do not invent documents to clear warnings.

## QA and limits
Full Node regression 1,216/1,216 (264 critical, 948 extended, 4 media; 118 registered files). Seven new tests. Rich restaurant cold check verified 794 journals, 627 movements, 4 POs; hash unchanged. Actual API-driven inventory completion suite tests both outlet scopes and document corruption. Actual HTTP route/assets/CSP headers verified separately; Chromium direct navigation blocked by sandbox, so six browser scenarios rendered injected source with module binding and actual HTTP bridge. No direct navigation/CSP execution acceptance. Desktop and 390px mobile screenshots included. Final CSS layout refinement occurred after full Node run began; browser checks and actual asset-byte checks rerun against final CSS. Native build/readiness not rerun. Independent UAT 0/62; production NO_GO.

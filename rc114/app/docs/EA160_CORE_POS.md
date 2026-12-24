# EA160 core POS and release boundary

Targeted source inspection of cashier, waiter, kitchen, customer and Back Office. This is not a comprehensive feature parity audit or design freeze. EA154 finance commands, approval and evidence limits unchanged. No schema, monetary algorithms or dependency changes.

- Cashier inbox has independent text and source filters, result count, empty result state, reset, guest mismatch explanation, and preserved filter values during the read-only 5-second poll. Source classification uses existing `CASHIER` marker, `customer-` request ID namespace, otherwise waiter; it is presentation only. Accept/add commands unchanged. Polling does not replace a focused action control. Search focus is preserved by accessible label, not by first match.
- Kitchen station selection is independent of currently returned tickets; a selected station with zero current tickets is retained until reset. No mutation from refresh. Waiter list remains unchanged except shared control styling.
- Customer menu API returns only a public `profile` discriminator (`DEMO` or `CLEAN`); clean local is browse-only, explicit clean LAN provisioning remains necessary for self-order. Identity is taken from scoped outlet even if no branding palette was saved. Clean hero uses an actual catalog image when available, not demo rice, and hides when no suitable image exists. Clean categories use generic icons. Empty catalog has distinct copy. In read-only mode with no cart/pending/receipt, checkout and empty-cart chrome are hidden. Existing stored carts and receipt recovery are not discarded. Quantity controls preserve keyboard focus after list replacement. Customer menu is still synthetic beta, not real order acceptance.
- Back Office navigation retains RBAC-filtered links, displays result count, and supports Enter only for one visible search result. No access bypass. CSS changes target table scanning, focus and mobile control sizes rather than a full redesign.

## Release decisions

Keep offline-first and local-only design; no third-party cloud dependency. Bank evidence still TXT/CSV max 8 KiB. Physical Windows, phone LAN, printer, native Android/iOS, independent UAT, performance benchmark and complete onboarding remain open. Use verified cold snapshot before upgrade; restore snapshot for rollback. No production authorization.

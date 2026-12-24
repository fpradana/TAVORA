# EA190 — Management workspace & detail experience

Scope: targeted Back Office improvement of EA184, retaining its routes, access policies and financial algorithms. No new API, database schema, native package or paid dependency.

- EA185: navigation group + title search, whitespace tolerance, `/` shortcut outside editable controls and dialogs; expands collapsed desktop sidebar or mobile menu. Context breadcrumb links to the authorized parent section of a detail/create page. Sidebar active marker and section heading hierarchy.
- EA186: one shared native-dialog lifecycle for settlement, expense, inventory and journal drawers; 560px desktop detail surface (640px journal), compact mobile layout, sticky header, body scroll isolation and readable fields. Native modal remains open during dismiss animation, Escape and close button use the same path, focus returns to trigger. Tab/Shift+Tab wrap within visible enabled controls.
- EA187: shared required-field validation summary has jump-to-field controls. Editing fields removes their corresponding summary entry, removing a repeat row clears its obsolete error links. Backend validation and pending-command retry behavior unchanged. Custom forms and cross-field rules not redesigned.
- EA188: consistent typographic hierarchy and detail rows, form spacing, page header divider. Design not frozen; these are targeted layout refinements.
- EA189: drawer entrance 360ms, dismissal 180ms; reduced motion removes entrance and dismiss animation. Responsive checks at desktop 1440px and mobile 390px. No custom route interception or page-transition performance claims.
- EA190: synthetic Node/browser regression and source manifest. See QA results for run scope and retained initial failures.

Read-only drawers are snapshots from authorized workspace responses, not new financial actions. The bank creation scenario uses a real synthetic backend command. Physical Windows/phone/LAN/printer, Android/iOS, direct document navigation and independent UAT are separate acceptance gates. No production use.

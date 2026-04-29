IICT Inventory Management — Business Modules
---
1. Authentication & Users
Aspect	Details
Tables	users
Responsibilities	User lifecycle management, authentication, role-based access control, account activation/deactivation
Main Actions	Register user, login, update profile, change password, activate/deactivate account, assign role
Validation Rules	Email must be unique; role must be one of admin, inventory_manager, staff; password must be hashed before storage; is_active gates all authenticated operations
Risks / Edge Cases	No password reset flow defined in schema; no last-login or login-attempt tracking; deleting a user with RESTRICT FK references (e.g., a user who issued items) will fail — needs soft-delete or reassignment strategy; no session/token table (assumed handled by application layer)
---
2. Item Catalog
Aspect	Details
Tables	item_categories, items
Responsibilities	Master data management for all inventory items and their classifications
Main Actions	Create/edit/delete categories, create/edit items, set low-stock thresholds, view item details, search/filter by category or stock level
Validation Rules	Category name must be unique; current_stock >= 0; low_stock_threshold >= 0; unit required; category_id required and must exist (RESTRICT prevents orphan items); cannot delete a category that has items
Risks / Edge Cases	No unit-of-measure normalization (e.g., pcs, kg, litre are free-text strings — typos create fragmentation); no SKU or barcode field for physical item identification; current_stock is a mutable field maintained by triggers — any manual update bypasses the trigger contract; no item deactivation flag (only deletion, which is blocked by RESTRICT if receipts/issuances exist)
---
3. Inventory Control
Aspect	Details
Tables	items (read), v_low_stock_items (view)
Responsibilities	Stock level monitoring, low-stock alerting, stock reconciliation, inventory reporting
Main Actions	View current stock, view low-stock alerts, view stock history (via receipts + issuances), generate stock reports
Validation Rules	Stock cannot go below zero (CHECK constraint); quantity_issued must not exceed current_stock (trigger-enforced)
Risks / Edge Cases	Stock is a denormalized, trigger-maintained field — if triggers are disabled or bypassed, current_stock becomes stale; no stock adjustment mechanism for corrections (e.g., physical count reconciliation); no expiry date tracking; no location/shelf tracking within the warehouse; partial index on low stock is efficient but hides items above threshold from that query path
---
4. Receipts (Inbound)
Aspect	Details
Tables	item_receipts
Responsibilities	Recording incoming stock, supplier tracking, quality inspection, bill/payment status
Main Actions	Record receipt, update bill status, update quality status, view receipt history by item/supplier/date
Validation Rules	quantity_received > 0; receipt_date required; quality_status must be one of good, damaged, partial; bill_status must be one of paid, unpaid, pending; item_id and received_by must exist (RESTRICT)
Risks / Edge Cases	No duplicate prevention: same challan_no + item_id + date can be inserted twice, inflating stock; supplier_name is a free-text string — no normalized suppliers table means no supplier history or analytics; quality_status is set at receipt time but there is no downstream action if damaged or partial (e.g., should damaged goods still increase stock?); receipt trigger fires on INSERT only — no UPDATE/DELETE trigger to reverse stock adjustments if a receipt is edited or deleted
---
5. Requests (Outbound - Demand)
Aspect	Details
Tables	item_requests
Responsibilities	Staff demand capture, approval workflow, request lifecycle management
Main Actions	Submit request, approve/reject request, view pending requests, view request history, view rejection reasons
Validation Rules	quantity_requested > 0; status must be one of pending, approved, rejected, issued; approved_by nullable until review; rejection_reason should be set when status = rejected; department and purpose optional but recommended
Risks / Edge Cases	No stock check at request time: a request can be approved even if current_stock < quantity_requested — the shortfall is only caught at issuance (trigger); issued status exists on requests but is not automatically set when item_issuances is created — requires application logic to sync; reviewed_at is nullable with no constraint tying it to approved_by presence; no request cancellation by requester before approval; partial fulfillment is not supported — one request maps to one item and one quantity
---
6. Issuances (Outbound - Fulfillment)
Aspect	Details
Tables	item_issuances
Responsibilities	Physical stock disbursement, issuance record-keeping, stock decrement
Main Actions	Issue stock (manual or from approved request), view issuance history, view issuance by recipient/department/date
Validation Rules	quantity_issued > 0; stock must be sufficient (trigger-enforced); item_id and issued_by must exist; request_id optional
Risks / Edge Cases	Denormalized recipient data: recipient_name, recipient_room, recipient_dept are duplicated from item_requests — drift risk if request is updated after issuance; request_id is nullable — ad-hoc issuances bypass the request workflow entirely, creating a shadow process; no reverse issuance: if stock was issued by mistake, there is no return mechanism; the issuance trigger only fires on INSERT — editing or deleting an issuance row will not restore stock; no validation that quantity_issued <= quantity_requested when linked to a request
---
7. Tenders
Aspect	Details
Tables	tender_notices
Responsibilities	RFQ/tender notice publishing, tender lifecycle management
Main Actions	Create tender draft, publish tender, close/cancel tender, view tenders by status/deadline
Validation Rules	status must be one of draft, published, closed, cancelled; created_by must exist; rfq_number optional; submission_deadline optional
Risks / Edge Cases	Tenders are disconnected from inventory: no link to items or item_categories — a tender notice cannot specify which items are being procured; published_at is nullable with no constraint tying it to status = published; no tender response/bid tracking (no bids table); no tender item line items (e.g., quantities, specs); status transitions are not enforced at DB level (e.g., draft → published → closed vs arbitrary jumps)
---
8. Notifications
Aspect	Details
Tables	notifications
Responsibilities	In-app user alerts and messaging
Main Actions	Create notification, mark as read, view unread notifications, clear notifications
Validation Rules	type must be one of info, warning, alert, success; user_id must exist (CASCADE on user delete); is_read defaults to false
Risks / Edge Cases	No expiration/TTL: notifications accumulate forever unless manually deleted; no bulk read or auto-cleanup mechanism; no read tracking (who read what and when); partial index on unread is efficient but provides no insight into read history; notifications are application-generated — no user-to-user messaging capability
---
9. Audit Logging
Aspect	Details
Tables	audit_logs
Responsibilities	System-wide action traceability, compliance, debugging
Main Actions	Log user actions, query audit trail by user/table/record, generate compliance reports
Validation Rules	action and table_name expected (not NOT NULL); user_id nullable (SET NULL on user delete); record_id and details optional
Risks / Edge Cases	No automatic trigger-based logging: audit logs are not auto-populated by DB triggers — requires application-level instrumentation on every mutation, which is error-prone; details is unstructured TEXT — querying specific field changes is impossible without parsing; no IP address, user-agent, or request context captured; record_id is INT — incompatible with future UUID or composite-key tables; no retention/archival policy — table grows unbounded; no index on action column, making queries like "all DELETE actions" a full table scan
---
Cross-Cutting Concerns Summary
Concern	Status
Stock integrity	Enforced via triggers + CHECK, but bypassable via direct UPDATE
Workflow state sync	item_requests.status = issued must be manually synced with item_issuances creation
Data normalization	supplier_name, recipient_* fields are denormalized strings
Reversibility	No undo/return mechanisms for receipts or issuances
Audit completeness	Application-dependent; not DB-enforced
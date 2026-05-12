/**
 * Reconcile summary service — faithful port of `reconcile_summary()` in
 * `apps/balance_check/api/routes.py` (the Python implementation, lines
 * 1649-1970).
 *
 * Quick overview of all reconciliation checks — shows at a glance whether
 * everything balances. Read-only against Opera SQL.
 *
 * The four checks (debtors, creditors, cashbook, VAT) are each wrapped in
 * try/catch so a failure in one doesn't break the others — each appears
 * in `checks` with `reconciled: false` + `error` if it failed.
 */
import type { Knex } from 'knex';
import type { ReconcileSummaryResponse } from '../types.js';
export declare function reconcileSummary(db: Knex): Promise<ReconcileSummaryResponse>;
//# sourceMappingURL=reconcile-summary.d.ts.map
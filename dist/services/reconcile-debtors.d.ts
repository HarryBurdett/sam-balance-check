/**
 * Debtors reconciliation — faithful port of `reconcile_debtors()`
 * from `apps/balance_check/api/routes.py`.
 *
 * Reconciles Sales Ledger (stran) to Debtors Control Account (NL).
 * Compares outstanding balances in stran with the control account in
 * nacnt/ntran.
 *
 * Read-only against Opera SQL.
 *
 * NOTE on parity:
 *   The Python `reconcile_debtors` and `reconcile_creditors` have
 *   structurally similar but not identical variance-analysis sections.
 *   We use the shared `analyseVariance` helper, which produces the
 *   creditors-shape (`summary` nesting). This is a MINOR shape
 *   divergence from Python debtors, which has flat top-level fields
 *   (`value_diff_total`, `nl_only_total`, `sl_only_total`).
 *   See docs/sam-rewrite/progress.md for the follow-up to align
 *   the debtors response shape exactly.
 */
import type { Knex } from 'knex';
import { type BreakdownRow, type MasterTxnVarianceRow, type TransferFilePendingRow } from './sub-ledger-reconcile.js';
import { type ControlAccountDetail } from './control-account-details.js';
export interface AgedAnalysisRow {
    age_band: string;
    count: number;
    total: number;
}
export interface TopCustomer {
    account: string;
    name: string;
    invoice_count: number;
    outstanding: number;
}
export interface ReconcileDebtorsResponse {
    success: boolean;
    reconciliation_date: string;
    sales_ledger: {
        source: string;
        total_outstanding: number;
        transaction_count: number;
        breakdown_by_type: BreakdownRow[];
        transfer_file: {
            source: string;
            posted_to_nl: {
                count: number;
                total: number;
            };
            pending_transfer: {
                count: number;
                total: number;
                transactions: TransferFilePendingRow[];
            };
        };
        customer_master_check: {
            source: string;
            total: number;
            customer_count: number;
            matches_stran: boolean;
            balance_variance: number;
            customers_with_balance_issues: MasterTxnVarianceRow[];
            total_customers_with_issues: number;
        };
    };
    nominal_ledger: {
        source: string;
        control_accounts: ControlAccountDetail[];
        total_balance: number;
        current_year: number;
    };
    variance: {
        amount: number;
        absolute: number;
        sales_ledger_total: number;
        transfer_file_posted: number;
        transfer_file_pending: number;
        nominal_ledger_total: number;
        posted_variance: number;
        posted_variance_abs: number;
        reconciled: boolean;
        has_pending_transfers: boolean;
    };
    status: 'RECONCILED' | 'UNRECONCILED';
    message?: string;
    details: unknown[];
    control_account_used: string;
    /**
     * Debtors-shape variance analysis: flat top-level `sl_*` /
     * `value_diff_*` / `nl_only_*` keys per legacy
     * `reconcile_debtors`. The nested `summary.{nl_only,sl_only,
     * value_differences}` block is included for backwards-compat.
     */
    variance_analysis?: Record<string, unknown>;
    aged_analysis?: AgedAnalysisRow[];
    top_customers?: TopCustomer[];
    error?: string;
}
export declare function reconcileDebtors(db: Knex): Promise<ReconcileDebtorsResponse>;
//# sourceMappingURL=reconcile-debtors.d.ts.map
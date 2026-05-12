/**
 * Creditors reconciliation — faithful port of `reconcile_creditors()`
 * from `apps/balance_check/api/routes.py`.
 *
 * Reconciles Purchase Ledger (ptran) to Creditors Control Account (NL).
 * Compares outstanding balances in ptran with the control account in
 * nacnt/ntran.
 *
 * Read-only against Opera SQL.
 */
import type { Knex } from 'knex';
import { type BreakdownRow, type MasterTxnVarianceRow, type TransferFilePendingRow } from './sub-ledger-reconcile.js';
import { type ControlAccountDetail } from './control-account-details.js';
import { type VarianceAnalysisResult } from './variance-analysis.js';
export interface AgedAnalysisRow {
    age_band: string;
    count: number;
    total: number;
}
export interface TopSupplier {
    account: string;
    name: string;
    invoice_count: number;
    outstanding: number;
}
export interface ReconcileCreditorsResponse {
    success: boolean;
    reconciliation_date: string;
    purchase_ledger: {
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
        supplier_master_check: {
            source: string;
            total: number;
            supplier_count: number;
            matches_ptran: boolean;
            balance_variance: number;
            suppliers_with_balance_issues: MasterTxnVarianceRow[];
            total_suppliers_with_issues: number;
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
        purchase_ledger_total: number;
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
    variance_analysis?: VarianceAnalysisResult;
    aged_analysis?: AgedAnalysisRow[];
    top_suppliers?: TopSupplier[];
    error?: string;
}
export declare function reconcileCreditors(db: Knex): Promise<ReconcileCreditorsResponse>;
//# sourceMappingURL=reconcile-creditors.d.ts.map
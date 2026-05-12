/**
 * Pure helper functions for sub-ledger ↔ control-account reconciliation.
 *
 * Faithful port of `apps/balance_check/logic/sub_ledger_reconcile.py`.
 *
 * The balance-check route handlers `reconcileCreditors` and `reconcileDebtors`
 * share the same overall shape (7 phases — outstanding totals, breakdown by
 * type, master totals, master-vs-txn variance, transfer-file pending list,
 * transfer-file summary, control-account YTD movement). They differ only in
 * which table/field names to use. This module extracts the shared shape into
 * pure helpers parameterised by a LedgerSpec.
 *
 * READ-ONLY queries with NOLOCK hints (consistent with CLAUDE.md locking
 * rules for read paths). Returns plain objects so the route handler can
 * assemble the JSON response.
 *
 * Behaviour preserved exactly — SQL copied verbatim from the Python helpers,
 * parameterised only on the LedgerSpec field names.
 */
import type { Knex } from 'knex';
/**
 * Identifies a sub-ledger triple (master table, txn table, transfer file).
 *
 * Field names spelled exactly as they appear in the Opera schema snapshot.
 */
export interface LedgerSpec {
    txnTable: string;
    txnAccountField: string;
    txnBalanceField: string;
    txnTypeField: string;
    masterTable: string;
    masterAccountField: string;
    masterNameField: string;
    masterBalanceField: string;
    transferTable: string;
    transferDoneField: string;
}
export declare const CREDITORS: LedgerSpec;
export declare const DEBTORS: LedgerSpec;
export interface OutstandingResult {
    total_outstanding: number;
    transaction_count: number;
}
/**
 * Total outstanding balance + count for the sub-ledger.
 *
 * Excludes orphan rows (where the account no longer exists in the
 * master table) so the figure compares like-for-like with the
 * master-balance check.
 */
export declare function fetchOutstanding(db: Knex, spec: LedgerSpec): Promise<OutstandingResult>;
export interface BreakdownRow {
    type: string;
    description: string;
    count: number;
    total: number;
}
/**
 * Breakdown of outstanding balance by transaction type.
 */
export declare function fetchBreakdownByType(db: Knex, spec: LedgerSpec, typeDescriptions: Record<string, string>): Promise<BreakdownRow[]>;
export interface MasterTotalsResult {
    total_balance: number;
    count: number;
}
/**
 * Total balance and count from the master table (only non-zero balances).
 */
export declare function fetchMasterTotals(db: Knex, spec: LedgerSpec): Promise<MasterTotalsResult>;
export interface MasterTxnVarianceRow {
    account: string;
    name: string;
    master_balance: number;
    transaction_balance: number;
    variance: number;
}
/**
 * Per-account rows where master balance disagrees with txn-table balance.
 *
 * Used to highlight specific accounts that need investigation when the
 * sub-ledger ↔ control-account reconciliation breaks. Variance threshold
 * is 0.01 (one penny) — this is a finance system, no tolerance.
 */
export declare function fetchMasterTxnVariance(db: Knex, spec: LedgerSpec): Promise<MasterTxnVarianceRow[]>;
export interface TransferFilePendingRow {
    nominal_account: string;
    type: string;
    date: string;
    value: number;
    reference: string;
    comment: string;
}
/**
 * Transactions sitting in the transfer file (pnoml/snoml) waiting to post to NL.
 *
 * Done flag = 'Y' means already posted; anything else is pending.
 * Column naming differs between pnoml (px_*) and snoml (sx_*) so the
 * SELECT spells columns explicitly.
 */
export declare function fetchTransferFilePending(db: Knex, spec: LedgerSpec): Promise<TransferFilePendingRow[]>;
export interface TransferFileSummaryResult {
    posted: {
        count: number;
        total: number;
    };
    pending: {
        count: number;
        total: number;
    };
}
/**
 * Posted vs pending counts/totals from the transfer file.
 */
export declare function fetchTransferFileSummary(db: Knex, spec: LedgerSpec): Promise<TransferFileSummaryResult>;
//# sourceMappingURL=sub-ledger-reconcile.d.ts.map
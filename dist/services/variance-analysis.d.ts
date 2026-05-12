/**
 * Sub-ledger ↔ Nominal Ledger transaction variance analysis.
 *
 * Faithful port of the variance-analysis section inside
 * `reconcile_creditors` (lines ~285-720 of `apps/balance_check/api/routes.py`)
 * and the matching section inside `reconcile_debtors`. The two endpoints
 * use identical matching logic — extracted here once to mirror the
 * existing `sub_ledger_reconcile.py` extraction pattern.
 *
 * Matching strategy (4 priority tiers — preserved exactly):
 *   1. Reference match (nt_cmnt = pt_trref / st_trref) — most reliable
 *      - Generic refs ('rec', 'pay', 'contra', etc.) require exact value (£0.10 tol)
 *      - Specific refs allow 10% or £10 tolerance
 *   2. Date + value + supplier-account
 *   3. Date + value
 *   4. Value + supplier-account (£0.02 tolerance)
 *
 * NB: behaviour preserved exactly — sign conventions, rounding, supplier
 * name lookups, all match the Python implementation.
 */
import type { Knex } from 'knex';
export interface VarianceAnalysisItem {
    source: string;
    date: string;
    reference: string;
    supplier: string;
    type: string;
    value: number;
    note: string;
    category?: 'NL_ONLY' | 'PL_ONLY' | 'VALUE_DIFF' | 'OTHER';
    nl_value?: number;
    pl_value?: number;
    pl_balance?: number;
    match_type?: string;
}
export interface VarianceAnalysisResult {
    items: VarianceAnalysisItem[];
    count: number;
    value_diff_count: number;
    nl_only_count: number;
    pl_only_count: number;
    small_balance_count: number;
    summary: {
        nl_only: {
            count: number;
            total: number;
            description: string;
        };
        pl_only: {
            count: number;
            total: number;
            description: string;
        };
        value_differences: {
            count: number;
            total: number;
            description: string;
        };
    };
    nl_total_check: number;
    pl_total_check: number;
}
export interface VarianceAnalysisOptions {
    /** Side identification — 'creditors' or 'debtors' — controls labels and master spec lookups. */
    side: 'creditors' | 'debtors';
    /** Control-account codes that have been identified for the NL side. */
    controlAccountCodes: string[];
    /** Current fiscal year (used to filter PL/SL transactions). */
    currentYear: number;
    /** Variance amount (PL - NL) — used for "exact match to variance" detection. */
    varianceAmount: number;
    /**
     * Whether to filter NL transactions to current year only.
     *
     * - Creditors: TRUE — Python filters by nt_year = current_year.
     * - Debtors: FALSE — Python pulls ALL years; old SL transactions need matching too
     *   (per comment in routes.py: "We need all years to properly match against SL
     *   transactions that may be old").
     */
    filterNlByCurrentYear: boolean;
    /**
     * Whether to run the analysis regardless of variance magnitude.
     *
     * - Creditors: FALSE — Python only populates the analysis when
     *   `variance_abs >= 0.01`; otherwise returns the empty shape.
     * - Debtors: TRUE — Python comment "Provide drill-down into
     *   transactions even when reconciled" — always runs.
     */
    alwaysRun: boolean;
}
/**
 * Run the full sub-ledger ↔ NL variance analysis. Returns nothing if the
 * variance is below £0.01 — matches the Python early-out behaviour.
 *
 * The empty result still has the right shape so the caller can stitch it
 * into the response without conditionals.
 */
export declare function analyseVariance(db: Knex, opts: VarianceAnalysisOptions): Promise<VarianceAnalysisResult>;
//# sourceMappingURL=variance-analysis.d.ts.map
/**
 * VAT variance drill-down — faithful port of `vat_variance_drilldown()`
 * from `apps/balance_check/api/routes.py`.
 *
 * Drill-down to identify causes of VAT variance between zvtran and the
 * nominal ledger. Shows transactions that don't reconcile.
 */
import type { Knex } from 'knex';
interface UncommittedByPeriodRow {
    year: number;
    month: number;
    type: string;
    count: number;
    total: number;
}
interface NominalByPeriodRow {
    account: string;
    year: number;
    period: number;
    count: number;
    total: number;
}
interface LargestUncommittedRow {
    date: string;
    type: string;
    vat_amount: number;
    net_amount: number;
    vat_code: string;
}
export interface VatVarianceDrilldownResponse {
    success: boolean;
    vat_nominal_accounts?: string[];
    analysis?: {
        uncommitted_by_period: UncommittedByPeriodRow[];
        nominal_by_period: NominalByPeriodRow[];
        largest_uncommitted: LargestUncommittedRow[];
        [accountKey: string]: unknown;
    };
    summary?: {
        uncommitted_vat: {
            output: number;
            input: number;
            net: number;
            record_count: number;
        };
        nominal_balance: {
            total: number;
            record_count: number;
        };
        variance: number;
        variance_explanation: string[];
    };
    error?: string;
}
export declare function vatVarianceDrilldown(db: Knex): Promise<VatVarianceDrilldownResponse>;
export {};
//# sourceMappingURL=vat-variance-drilldown.d.ts.map
/**
 * VAT reconciliation — faithful port of `reconcile_vat()` from
 * `apps/balance_check/api/routes.py`.
 *
 * Reconciles VAT accounts. Compares VAT liability in NL to VAT
 * transactions across:
 *   - Quarterly VAT (uncommitted from zvtran + committed from nvat)
 *   - YTD VAT (nvat totals)
 *   - NL VAT accounts (ntran + nacnt)
 *
 * Read-only against Opera SQL.
 */
import type { Knex } from 'knex';
import { type QuarterInfo, type VatCode, type VatAggregate, type NlVatMovement } from './vat-helpers.js';
interface NominalAccountSummary {
    account: string;
    description: string;
    type: 'Output' | 'Input' | 'Mixed';
    brought_forward: number;
    current_year_debits: number;
    current_year_credits: number;
    current_year_net: number;
    closing_balance: number;
}
interface VatBankTransaction {
    date: string;
    amount: number;
    reference: string;
    account: string;
}
export interface ReconcileVatResponse {
    success: boolean;
    reconciliation_date?: string;
    quarter_info?: QuarterInfo;
    vat_codes?: VatCode[];
    current_quarter?: {
        output_vat: {
            source: string;
            total_vat: number;
            by_code: VatAggregate['by_code'];
            quarter: string;
        };
        input_vat: {
            source: string;
            total_vat: number;
            by_code: VatAggregate['by_code'];
            quarter: string;
        };
        uncommitted: {
            source: string;
            quarter: string;
            period_start: string;
            period_end: string;
            output_vat: {
                total: number;
                by_code: VatAggregate['by_code'];
            };
            input_vat: {
                total: number;
                by_code: VatAggregate['by_code'];
            };
            net_liability: number;
            description: string;
        };
        nominal_movements: {
            source: string;
            quarter: string;
            period_start: string;
            period_end: string;
            accounts: NlVatMovement[];
            output_vat_total: number;
            input_vat_total: number;
            net_movement: number;
        };
    };
    year_to_date?: {
        output_vat: {
            source: string;
            total_vat: number;
            by_code: VatAggregate['by_code'];
            current_year: number;
        };
        input_vat: {
            source: string;
            total_vat: number;
            by_code: VatAggregate['by_code'];
            current_year: number;
        };
        nominal_accounts: {
            source: string;
            accounts: NominalAccountSummary[];
            total_balance: number;
            current_year: number;
        };
    };
    vat_balance?: {
        total_uncommitted_vat: number;
        total_uncommitted_output: number;
        total_uncommitted_input: number;
        vat_account_balance: number;
        vat_bank_transactions: VatBankTransaction[];
        vat_bank_total: number;
        expected_balance: number;
        balance_variance: number;
        reconciled: boolean;
    };
    variance?: {
        quarter: {
            uncommitted_output: number;
            uncommitted_input: number;
            uncommitted_net: number;
            nl_output_movement: number;
            nl_input_movement: number;
            nl_net_movement: number;
            variance_amount: number;
            variance_absolute: number;
            reconciled: boolean;
        };
        year_to_date: {
            nvat_output_total: number;
            nvat_input_total: number;
            nvat_net_liability: number;
            nominal_ledger_balance: number;
            variance_amount: number;
            variance_absolute: number;
            reconciled: boolean;
        };
    };
    status?: 'RECONCILED' | 'VARIANCE' | 'UNRECONCILED';
    message?: string;
    error?: string;
}
export declare function reconcileVat(db: Knex): Promise<ReconcileVatResponse>;
export {};
//# sourceMappingURL=reconcile-vat.d.ts.map
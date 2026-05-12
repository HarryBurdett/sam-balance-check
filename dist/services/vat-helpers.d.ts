/**
 * Pure helpers for the VAT reconciliation route handler.
 *
 * Faithful port of `apps/balance_check/logic/vat_reconcile.py`.
 *
 * Phases (matches Python exactly):
 *   1. Quarter detection (most-recent zvtran/nvat date → calendar quarter)
 *   2. VAT-codes-with-rates fetch (ztax + date-based rate selection) —
 *      now lives in @sqlrag/sam-shared so gocardless can reuse it
 *   3. VAT-by-code aggregation, repeated four times:
 *        - zvtran uncommitted output (va_done=0, va_vattype='S')
 *        - zvtran uncommitted input  (va_done=0, va_vattype='P')
 *        - nvat   committed   output (nv_vattype='S')
 *        - nvat   committed   input  (nv_vattype='P')
 *   4. NL movement summary across VAT accounts (ntran + nacnt desc)
 *   5. Variance computation + reporting (stays inline in the endpoint)
 */
import type { Knex } from 'knex';
export interface QuarterInfo {
    current_quarter: string;
    quarter_start: string;
    quarter_end: string;
    quarters: Array<{
        name: string;
        start: string;
        end: string;
        is_current: boolean;
    }>;
}
/**
 * Calculate VAT quarter start/end dates based on standard UK calendar
 * quarters. Returns current quarter dates plus the 3 previous quarters
 * for reference. Faithful port of `get_vat_quarter_dates()`.
 */
export declare function getVatQuarterDates(referenceDate?: Date | null): QuarterInfo;
export interface VatCode {
    code: string;
    description: string;
    rate: number;
    type: string;
    nominal_account: string;
}
export interface VatCodesResult {
    vat_codes: VatCode[];
    output_nominal_accounts: Set<string>;
    input_nominal_accounts: Set<string>;
}
/**
 * Read ztax and compute the applicable rate for `refDate`.
 * Thin wrapper over the shared helper that maps to balance-check's
 * existing snake_case shape so the rest of the module is unchanged.
 */
export declare function fetchVatCodesWithRates(db: Knex, refDate: Date): Promise<VatCodesResult>;
export interface VatAggregate {
    total_vat: number;
    by_code: Array<{
        vat_code: string;
        transaction_count: number;
        vat_amount: number;
        net_amount?: number;
    }>;
}
/**
 * Aggregate uncommitted (va_done=0) VAT transactions from zvtran for a
 * date range. Faithful port of `fetch_zvtran_aggregate`.
 */
export declare function fetchZvtranAggregate(db: Knex, opts: {
    vattype: 'S' | 'P';
    quarterStart: string;
    quarterEnd: string;
    includeNet?: boolean;
}): Promise<VatAggregate>;
/**
 * Aggregate committed VAT transactions from nvat for a date range.
 * Faithful port of `fetch_nvat_aggregate`.
 */
export declare function fetchNvatAggregate(db: Knex, opts: {
    vattype: 'S' | 'P';
    periodStart: string;
    periodEnd: string;
}): Promise<VatAggregate>;
export interface NlVatMovement {
    account: string;
    description: string;
    type: 'Output' | 'Input' | 'Mixed';
    debits: number;
    credits: number;
    net: number;
    transaction_count: number;
}
export interface NlMovementResult {
    accounts: NlVatMovement[];
    output_total: number;
    input_total: number;
}
/**
 * For each VAT-related NL account, fetch ntran movement and summarise.
 * Faithful port of `fetch_nl_vat_movements`.
 */
export declare function fetchNlVatMovements(db: Knex, opts: {
    outputNominalAccounts: Set<string>;
    inputNominalAccounts: Set<string>;
    periodStart: string;
    periodEnd: string;
}): Promise<NlMovementResult>;
//# sourceMappingURL=vat-helpers.d.ts.map
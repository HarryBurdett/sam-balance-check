/**
 * Helpers for fetching nominal-ledger control-account details + transactions.
 *
 * Faithful port of the inline logic from `apps/balance_check/api/routes.py`
 * inside `reconcile_creditors` and `reconcile_debtors` — extracted here
 * because both endpoints use identical NL-side logic, only differing by
 * sign convention (creditors negate ntran totals, debtors don't).
 */
import type { Knex } from 'knex';
export interface NtranByYearRow {
    year: number;
    debits: number;
    credits: number;
    net: number;
}
export interface ControlAccountDetail {
    account: string;
    description: string;
    brought_forward: number;
    current_year: number;
    current_year_debits: number;
    current_year_credits: number;
    current_year_net: number;
    closing_balance: number;
    ntran_by_year: NtranByYearRow[];
}
export interface ControlAccountDetailsResult {
    details: ControlAccountDetail[];
    /** Total balance across all control accounts, applying the side's sign convention. */
    nlTotal: number;
    currentYear: number;
    controlAccountCodes: string[];
}
/**
 * Fetch control-account details with ntran year breakdown and balance.
 *
 * @param db - Knex pool against the per-company Opera SE database
 * @param controlAccountCode - The configured control account code (e.g. "2100" for creditors)
 * @param descriptionLike - The LIKE pattern for finding additional matching accounts (e.g. "%Creditor%Control%")
 * @param descriptionLike2 - A second LIKE pattern (e.g. "%Trade%Creditor%")
 * @param negateForBalance - If true, the balance is negated for comparison with the sub-ledger
 *                           (creditors: yes, debtors: no)
 */
export declare function fetchControlAccountDetails(db: Knex, controlAccountCode: string, descriptionLike: string, descriptionLike2: string, negateForBalance: boolean): Promise<ControlAccountDetailsResult>;
//# sourceMappingURL=control-account-details.d.ts.map
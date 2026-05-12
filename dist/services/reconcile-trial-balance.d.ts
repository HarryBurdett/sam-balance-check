/**
 * Trial Balance check — faithful port of `reconcile_trial_balance()`
 * from `apps/balance_check/api/routes.py`.
 *
 * Verifies the nominal ledger as a whole balances (debits = credits).
 * Returns all nominal accounts with brought-forward, current-year
 * movements, and closing balances. Read-only against Opera SQL.
 */
import type { Knex } from 'knex';
export interface TrialBalanceAccount {
    account: string;
    description: string;
    type: string;
    type_name: string;
    bf_balance: number;
    current_debits: number;
    current_credits: number;
    current_net: number;
    closing_balance: number;
}
export interface TrialBalanceSummary {
    brought_forward: {
        debits: number;
        credits: number;
        variance: number;
        balanced: boolean;
    };
    current_year: {
        debits: number;
        credits: number;
        variance: number;
        balanced: boolean;
    };
    closing: {
        debits: number;
        credits: number;
        variance: number;
        balanced: boolean;
    };
    account_count: number;
}
export interface TrialBalanceResponse {
    success: boolean;
    reconciliation_date: string;
    summary?: TrialBalanceSummary;
    accounts: TrialBalanceAccount[];
    status: 'BALANCED' | 'UNBALANCED';
    message: string;
    current_year?: number;
    error?: string;
}
export declare function reconcileTrialBalance(db: Knex): Promise<TrialBalanceResponse>;
//# sourceMappingURL=reconcile-trial-balance.d.ts.map
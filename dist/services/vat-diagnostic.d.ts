/**
 * VAT diagnostic — faithful port of `vat_diagnostic()` from
 * `apps/balance_check/api/routes.py`.
 *
 * Diagnostic endpoint to check VAT table data availability. Each table
 * check is independent — if one query fails, the others still run.
 */
import type { Knex } from 'knex';
export interface VatDiagnosticResponse {
    tables: Record<string, Record<string, unknown> | {
        error: string;
    }>;
    error?: string;
}
export declare function vatDiagnostic(db: Knex): Promise<VatDiagnosticResponse>;
//# sourceMappingURL=vat-diagnostic.d.ts.map
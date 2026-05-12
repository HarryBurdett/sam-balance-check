import { getControlAccounts } from '../_shared/index.js';
import { DEBTORS, fetchOutstanding, fetchBreakdownByType, fetchMasterTotals, fetchMasterTxnVariance, fetchTransferFilePending, fetchTransferFileSummary, } from './sub-ledger-reconcile.js';
import { fetchControlAccountDetails, } from './control-account-details.js';
import { analyseVariance } from './variance-analysis.js';
/**
 * Translate the shared variance-analysis result (which uses the
 * creditors `pl_*` key names) into the canonical debtors response
 * shape — exactly as legacy `reconcile_debtors` emits
 * (apps/balance_check/api/routes.py).
 *
 * Legacy debtors fields (flat — no `summary` nesting):
 *   items[], count
 *   value_diff_count, value_diff_total
 *   nl_only_count,   nl_only_total
 *   sl_only_count,   sl_only_total
 *   small_balance_count
 *   nl_total_check,  sl_total_check
 *   note
 */
function adaptForDebtors(v) {
    if (!v)
        return undefined;
    return {
        items: v.items,
        count: v.count,
        value_diff_count: v.value_diff_count,
        value_diff_total: v.summary.value_differences.total,
        nl_only_count: v.nl_only_count,
        nl_only_total: v.summary.nl_only.total,
        sl_only_count: v.pl_only_count,
        sl_only_total: v.summary.pl_only.total,
        small_balance_count: v.small_balance_count,
        nl_total_check: v.nl_total_check,
        sl_total_check: v.pl_total_check,
        note: null,
    };
}
function r2(n) {
    return Math.round(n * 100) / 100;
}
function formatNow() {
    const now = new Date();
    const pad = (n, w = 2) => String(n).padStart(w, '0');
    return (`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
        `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
}
export async function reconcileDebtors(db) {
    try {
        const controlAccounts = await getControlAccounts(db);
        const debtorsControl = controlAccounts.debtorsControl;
        // ========== SALES LEDGER (stran) — phases extracted to helpers ==========
        const outstanding = await fetchOutstanding(db, DEBTORS);
        const slTotal = outstanding.total_outstanding;
        const slCount = outstanding.transaction_count;
        const typeNames = {
            I: 'Invoices',
            C: 'Credit Notes',
            R: 'Receipts',
            B: 'Brought Forward',
        };
        const slByType = await fetchBreakdownByType(db, DEBTORS, typeNames);
        const master = await fetchMasterTotals(db, DEBTORS);
        const snameTotal = master.total_balance;
        const snameCount = master.count;
        const customerBalanceIssues = await fetchMasterTxnVariance(db, DEBTORS);
        // ========== TRANSFER FILE (snoml) — phases extracted to helpers ==========
        const pendingTransactions = await fetchTransferFilePending(db, DEBTORS);
        const transferSummary = await fetchTransferFileSummary(db, DEBTORS);
        const slPostedCount = transferSummary.posted.count;
        const slPostedTotal = transferSummary.posted.total;
        const slPendingCount = transferSummary.pending.count;
        const slPendingTotal = transferSummary.pending.total;
        // ========== NOMINAL LEDGER (nacnt/ntran) ==========
        const nlResult = await fetchControlAccountDetails(db, debtorsControl, '%Debtor%Control%', '%Trade%Debtor%', false);
        const nlTotal = nlResult.nlTotal;
        const currentYear = nlResult.currentYear;
        const nlDetails = nlResult.details;
        // ========== VARIANCE CALCULATION ==========
        const variance = slTotal - nlTotal;
        const varianceAbs = Math.abs(variance);
        const variancePosted = slPostedTotal - nlTotal;
        const variancePostedAbs = Math.abs(variancePosted);
        // ========== VARIANCE ANALYSIS ==========
        // Debtors: pull NL across ALL years (matches Python comment), and
        // run analysis even when reconciled.
        const varianceAnalysis = await analyseVariance(db, {
            side: 'debtors',
            controlAccountCodes: nlResult.controlAccountCodes,
            currentYear,
            varianceAmount: variance,
            filterNlByCurrentYear: false,
            alwaysRun: true,
        });
        // ========== AGED ANALYSIS ==========
        const agedSql = `
      SELECT
        CASE
          WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 30 THEN 'Current (0-30 days)'
          WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 60 THEN '31-60 days'
          WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 90 THEN '61-90 days'
          ELSE 'Over 90 days'
        END AS age_band,
        COUNT(*) AS count,
        SUM(st_trbal) AS total
      FROM stran
      WHERE st_trbal <> 0
        AND RTRIM(st_account) IN (SELECT RTRIM(sn_account) FROM sname)
      GROUP BY CASE
        WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 30 THEN 'Current (0-30 days)'
        WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 60 THEN '31-60 days'
        WHEN DATEDIFF(day, st_trdate, GETDATE()) <= 90 THEN '61-90 days'
        ELSE 'Over 90 days'
      END
      ORDER BY MIN(DATEDIFF(day, st_trdate, GETDATE()))
    `;
        let agedRows = [];
        try {
            const result = (await db.raw(agedSql));
            agedRows = Array.isArray(result) ? result : [];
        }
        catch {
            agedRows = [];
        }
        const agedAnalysis = agedRows.map((row) => ({
            age_band: row.age_band,
            count: Number(row.count ?? 0),
            total: r2(Number(row.total ?? 0)),
        }));
        // ========== TOP CUSTOMERS ==========
        const topCustomersSql = `
      SELECT TOP 10
        RTRIM(s.sn_account) AS account,
        RTRIM(s.sn_name) AS customer_name,
        COUNT(*) AS invoice_count,
        SUM(st.st_trbal) AS outstanding
      FROM stran WITH (NOLOCK) st
      JOIN sname WITH (NOLOCK) s ON st.st_account = s.sn_account
      WHERE st.st_trbal <> 0
      GROUP BY s.sn_account, s.sn_name
      ORDER BY SUM(st.st_trbal) DESC
    `;
        let topRows = [];
        try {
            const result = (await db.raw(topCustomersSql));
            topRows = Array.isArray(result) ? result : [];
        }
        catch {
            topRows = [];
        }
        const topCustomers = topRows.map((row) => ({
            account: row.account ?? '',
            name: row.customer_name ?? '',
            invoice_count: Number(row.invoice_count ?? 0),
            outstanding: r2(Number(row.outstanding ?? 0)),
        }));
        const reconciled = varianceAbs < 0.005;
        const status = reconciled ? 'RECONCILED' : 'UNRECONCILED';
        let message;
        if (reconciled) {
            if (slPendingCount > 0) {
                message =
                    `Sales Ledger reconciles to Nominal Ledger. ${slPendingCount} transactions ` +
                        `(£${Math.abs(slPendingTotal).toLocaleString('en-GB', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        })}) in transfer file pending.`;
            }
            else {
                message = 'Sales Ledger reconciles to Nominal Ledger Debtors Control';
            }
        }
        else if (variance > 0) {
            message = `Sales Ledger is £${varianceAbs.toLocaleString('en-GB', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })} MORE than Nominal Ledger Control`;
        }
        else {
            message = `Sales Ledger is £${varianceAbs.toLocaleString('en-GB', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })} LESS than Nominal Ledger Control`;
        }
        return {
            success: true,
            reconciliation_date: formatNow(),
            sales_ledger: {
                source: 'stran (Sales Ledger Transactions)',
                total_outstanding: r2(slTotal),
                transaction_count: slCount,
                breakdown_by_type: slByType,
                transfer_file: {
                    source: 'snoml (Sales to Nominal Transfer File)',
                    posted_to_nl: { count: slPostedCount, total: r2(slPostedTotal) },
                    pending_transfer: {
                        count: slPendingCount,
                        total: r2(slPendingTotal),
                        transactions: pendingTransactions,
                    },
                },
                customer_master_check: {
                    source: 'sname (Customer Master)',
                    total: r2(snameTotal),
                    customer_count: snameCount,
                    matches_stran: Math.abs(slTotal - snameTotal) < 0.01,
                    balance_variance: r2(slTotal - snameTotal),
                    customers_with_balance_issues: customerBalanceIssues.slice(0, 20),
                    total_customers_with_issues: customerBalanceIssues.length,
                },
            },
            nominal_ledger: {
                source: `ntran (Nominal Ledger - ${currentYear} only)`,
                control_accounts: nlDetails,
                total_balance: r2(nlTotal),
                current_year: currentYear,
            },
            variance: {
                amount: r2(variance),
                absolute: r2(varianceAbs),
                sales_ledger_total: r2(slTotal),
                transfer_file_posted: r2(slPostedTotal),
                transfer_file_pending: r2(slPendingTotal),
                nominal_ledger_total: r2(nlTotal),
                posted_variance: r2(variancePosted),
                posted_variance_abs: r2(variancePostedAbs),
                reconciled,
                has_pending_transfers: slPendingCount > 0,
            },
            status,
            message,
            details: [],
            control_account_used: debtorsControl,
            variance_analysis: adaptForDebtors(varianceAnalysis),
            aged_analysis: agedAnalysis,
            top_customers: topCustomers,
        };
    }
    catch (err) {
        return {
            success: false,
            error: err?.message ?? String(err),
            reconciliation_date: formatNow(),
            sales_ledger: {},
            nominal_ledger: {},
            variance: {},
            status: 'UNRECONCILED',
            details: [],
            control_account_used: '',
        };
    }
}
//# sourceMappingURL=reconcile-debtors.js.map
import { fetchVatCodesWithRates as sharedFetchVatCodesWithRates, } from '../_shared/index.js';
function r2(n) {
    return Math.round(n * 100) / 100;
}
function dateToYmd(year, month0, day) {
    // month0 is 0-indexed (Date convention)
    const mo = String(month0 + 1).padStart(2, '0');
    const da = String(day).padStart(2, '0');
    return `${year}-${mo}-${da}`;
}
/**
 * Calculate VAT quarter start/end dates based on standard UK calendar
 * quarters. Returns current quarter dates plus the 3 previous quarters
 * for reference. Faithful port of `get_vat_quarter_dates()`.
 */
export function getVatQuarterDates(referenceDate = null) {
    const ref = referenceDate ?? new Date();
    const year = ref.getFullYear();
    const month = ref.getMonth() + 1; // 1-indexed for the conditionals below
    let currentQStart;
    let currentQEnd;
    let quarterName;
    let quarterNum;
    if (month <= 3) {
        currentQStart = dateToYmd(year, 0, 1);
        currentQEnd = dateToYmd(year, 2, 31);
        quarterName = `Q1 ${year}`;
        quarterNum = 1;
    }
    else if (month <= 6) {
        currentQStart = dateToYmd(year, 3, 1);
        currentQEnd = dateToYmd(year, 5, 30);
        quarterName = `Q2 ${year}`;
        quarterNum = 2;
    }
    else if (month <= 9) {
        currentQStart = dateToYmd(year, 6, 1);
        currentQEnd = dateToYmd(year, 8, 30);
        quarterName = `Q3 ${year}`;
        quarterNum = 3;
    }
    else {
        currentQStart = dateToYmd(year, 9, 1);
        currentQEnd = dateToYmd(year, 11, 31);
        quarterName = `Q4 ${year}`;
        quarterNum = 4;
    }
    const quarters = [];
    for (let i = 0; i < 4; i++) {
        let qNum = quarterNum - i;
        let qYear = year;
        while (qNum <= 0) {
            qNum += 4;
            qYear -= 1;
        }
        let qStart;
        let qEnd;
        if (qNum === 1) {
            qStart = dateToYmd(qYear, 0, 1);
            qEnd = dateToYmd(qYear, 2, 31);
        }
        else if (qNum === 2) {
            qStart = dateToYmd(qYear, 3, 1);
            qEnd = dateToYmd(qYear, 5, 30);
        }
        else if (qNum === 3) {
            qStart = dateToYmd(qYear, 6, 1);
            qEnd = dateToYmd(qYear, 8, 30);
        }
        else {
            qStart = dateToYmd(qYear, 9, 1);
            qEnd = dateToYmd(qYear, 11, 31);
        }
        quarters.push({
            name: `Q${qNum} ${qYear}`,
            start: qStart,
            end: qEnd,
            is_current: i === 0,
        });
    }
    return {
        current_quarter: quarterName,
        quarter_start: currentQStart,
        quarter_end: currentQEnd,
        quarters,
    };
}
/**
 * Read ztax and compute the applicable rate for `refDate`.
 * Thin wrapper over the shared helper that maps to balance-check's
 * existing snake_case shape so the rest of the module is unchanged.
 */
export async function fetchVatCodesWithRates(db, refDate) {
    const result = await sharedFetchVatCodesWithRates(db, refDate);
    return {
        vat_codes: result.vatCodes,
        output_nominal_accounts: result.outputNominalAccounts,
        input_nominal_accounts: result.inputNominalAccounts,
    };
}
/**
 * Aggregate uncommitted (va_done=0) VAT transactions from zvtran for a
 * date range. Faithful port of `fetch_zvtran_aggregate`.
 */
export async function fetchZvtranAggregate(db, opts) {
    const includeNet = opts.includeNet ?? true;
    const sql = `
    SELECT
      va_anvat AS vat_code,
      COUNT(*) AS transaction_count,
      SUM(va_vatval) AS vat_amount,
      SUM(va_trvalue) AS net_amount
    FROM zvtran WITH (NOLOCK)
    WHERE va_vattype = ?
      AND va_done = 0
      AND va_taxdate >= ?
      AND va_taxdate <= ?
    GROUP BY va_anvat
    ORDER BY va_anvat
  `;
    const rows = (await db.raw(sql, [
        opts.vattype,
        opts.quarterStart,
        opts.quarterEnd,
    ]));
    let total = 0;
    const byCode = [];
    for (const row of Array.isArray(rows) ? rows : []) {
        const vatAmount = Number(row.vat_amount ?? 0);
        total += vatAmount;
        const item = {
            vat_code: row.vat_code ? String(row.vat_code).trim() : '',
            transaction_count: Number(row.transaction_count ?? 0),
            vat_amount: r2(vatAmount),
        };
        if (includeNet) {
            item.net_amount = r2(Number(row.net_amount ?? 0));
        }
        byCode.push(item);
    }
    return { total_vat: total, by_code: byCode };
}
/**
 * Aggregate committed VAT transactions from nvat for a date range.
 * Faithful port of `fetch_nvat_aggregate`.
 */
export async function fetchNvatAggregate(db, opts) {
    const sql = `
    SELECT
      nv_vatcode AS vat_code,
      COUNT(*) AS transaction_count,
      SUM(nv_vatval) AS vat_amount
    FROM nvat WITH (NOLOCK)
    WHERE nv_vattype = ?
      AND nv_date >= ?
      AND nv_date <= ?
    GROUP BY nv_vatcode
    ORDER BY nv_vatcode
  `;
    const rows = (await db.raw(sql, [
        opts.vattype,
        opts.periodStart,
        opts.periodEnd,
    ]));
    let total = 0;
    const byCode = [];
    for (const row of Array.isArray(rows) ? rows : []) {
        const vatAmount = Number(row.vat_amount ?? 0);
        total += vatAmount;
        byCode.push({
            vat_code: row.vat_code ? String(row.vat_code).trim() : '',
            transaction_count: Number(row.transaction_count ?? 0),
            vat_amount: r2(vatAmount),
        });
    }
    return { total_vat: total, by_code: byCode };
}
/**
 * For each VAT-related NL account, fetch ntran movement and summarise.
 * Faithful port of `fetch_nl_vat_movements`.
 */
export async function fetchNlVatMovements(db, opts) {
    const allAccounts = new Set([
        ...opts.outputNominalAccounts,
        ...opts.inputNominalAccounts,
    ]);
    const movements = [];
    let outputTotal = 0;
    let inputTotal = 0;
    for (const acnt of allAccounts) {
        const ntranSql = `
      SELECT
        SUM(CASE WHEN nt_value > 0 THEN nt_value ELSE 0 END) AS debits,
        SUM(CASE WHEN nt_value < 0 THEN ABS(nt_value) ELSE 0 END) AS credits,
        SUM(nt_value) AS net,
        COUNT(*) AS transaction_count
      FROM ntran WITH (NOLOCK)
      WHERE nt_acnt = ?
        AND nt_entr >= ?
        AND nt_entr <= ?
    `;
        const rows = (await db.raw(ntranSql, [acnt, opts.periodStart, opts.periodEnd]));
        const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (!row)
            continue;
        const debits = Number(row.debits ?? 0);
        const credits = Number(row.credits ?? 0);
        const net = Number(row.net ?? 0);
        const txnCount = Number(row.transaction_count ?? 0);
        if (txnCount <= 0)
            continue;
        const isOutput = opts.outputNominalAccounts.has(acnt);
        const isInput = opts.inputNominalAccounts.has(acnt);
        // Description from nacnt
        const nacntSql = `SELECT RTRIM(na_desc) AS description FROM nacnt WITH (NOLOCK) WHERE na_acnt = ?`;
        const descRows = (await db.raw(nacntSql, [acnt]));
        const description = descRows?.[0]?.description ?? '';
        movements.push({
            account: acnt,
            description,
            type: isOutput ? 'Output' : isInput ? 'Input' : 'Mixed',
            debits: r2(debits),
            credits: r2(credits),
            net: r2(net),
            transaction_count: txnCount,
        });
        if (isOutput)
            outputTotal += credits;
        if (isInput)
            inputTotal += debits;
    }
    return {
        accounts: movements,
        output_total: outputTotal,
        input_total: inputTotal,
    };
}
//# sourceMappingURL=vat-helpers.js.map
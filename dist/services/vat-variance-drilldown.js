function r2(n) {
    return Math.round(n * 100) / 100;
}
function formatGbp(n) {
    return n.toLocaleString('en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
export async function vatVarianceDrilldown(db) {
    try {
        // Get VAT nominal accounts from ztax
        const ztaxRows = (await db.raw(`
      SELECT DISTINCT tx_nominal
      FROM ztax WITH (NOLOCK)
      WHERE tx_ctrytyp = 'H'
        AND tx_nominal IS NOT NULL
        AND RTRIM(tx_nominal) != ''
    `));
        const vatNominals = [];
        for (const row of Array.isArray(ztaxRows) ? ztaxRows : []) {
            if (row.tx_nominal)
                vatNominals.push(String(row.tx_nominal).trim());
        }
        // 1. Uncommitted VAT totals by year/month
        const zvtranByPeriodRows = (await db.raw(`
      SELECT
        YEAR(va_taxdate) AS year,
        MONTH(va_taxdate) AS month,
        va_vattype AS vat_type,
        COUNT(*) AS transaction_count,
        SUM(va_vatval) AS vat_total
      FROM zvtran WITH (NOLOCK)
      WHERE va_done = 0
      GROUP BY YEAR(va_taxdate), MONTH(va_taxdate), va_vattype
      ORDER BY year DESC, month DESC, va_vattype
    `));
        const uncommittedByPeriod = (Array.isArray(zvtranByPeriodRows)
            ? zvtranByPeriodRows
            : []).map((r) => ({
            year: Number(r.year ?? 0),
            month: Number(r.month ?? 0),
            type: (r.vat_type ?? '').trim(),
            count: Number(r.transaction_count ?? 0),
            total: r2(Number(r.vat_total ?? 0)),
        }));
        // 2. Nominal ledger VAT movements by year/period
        const nominalByPeriod = [];
        for (const acnt of vatNominals) {
            const nlRows = (await db.raw(`
        SELECT nt_year AS year, nt_period AS period, COUNT(*) AS transaction_count, SUM(nt_value) AS total_value
        FROM ntran WITH (NOLOCK)
        WHERE nt_acnt = ?
        GROUP BY nt_year, nt_period
        ORDER BY nt_year DESC, nt_period DESC
        `, [acnt]));
            for (const row of Array.isArray(nlRows) ? nlRows : []) {
                nominalByPeriod.push({
                    account: acnt,
                    year: Number(row.year ?? 0),
                    period: Number(row.period ?? 0),
                    count: Number(row.transaction_count ?? 0),
                    total: r2(Number(row.total_value ?? 0)),
                });
            }
        }
        // 3. Largest uncommitted VAT transactions (top 50 returned, query top 100)
        const largestRows = (await db.raw(`
      SELECT TOP 100
        va_taxdate, va_vattype, va_vatval, va_trvalue, va_anvat
      FROM zvtran WITH (NOLOCK)
      WHERE va_done = 0
      ORDER BY ABS(va_vatval) DESC
    `));
        const largestUncommitted = (Array.isArray(largestRows) ? largestRows : [])
            .slice(0, 50)
            .map((r) => ({
            date: r.va_taxdate ? String(r.va_taxdate) : '',
            type: (r.va_vattype ?? '').trim(),
            vat_amount: r2(Number(r.va_vatval ?? 0)),
            net_amount: r2(Number(r.va_trvalue ?? 0)),
            vat_code: (r.va_anvat ?? '').trim(),
        }));
        // 4. NL entries on VAT accounts — largest transactions (first 2 accounts only)
        const accountSpecificEntries = {};
        for (const acnt of vatNominals.slice(0, 2)) {
            const nlEntryRows = (await db.raw(`
        SELECT TOP 50 nt_entr AS post_date, nt_value, nt_trnref, nt_posttyp, nt_year, nt_period
        FROM ntran WITH (NOLOCK)
        WHERE nt_acnt = ?
        ORDER BY ABS(nt_value) DESC
        `, [acnt]));
            const entries = (Array.isArray(nlEntryRows) ? nlEntryRows : []).map((r) => ({
                date: r.post_date ? String(r.post_date) : '',
                value: r2(Number(r.nt_value ?? 0)),
                reference: ((r.nt_trnref ?? '').trim()).slice(0, 40),
                type: (r.nt_posttyp ?? '').trim(),
                year: Number(r.nt_year ?? 0),
                period: Number(r.nt_period ?? 0),
            }));
            accountSpecificEntries[`largest_nl_entries_${acnt}`] = entries;
        }
        // 5. Summary comparison
        const totalUncRows = (await db.raw(`
      SELECT
        SUM(CASE WHEN va_vattype = 'S' THEN va_vatval ELSE 0 END) AS output_total,
        SUM(CASE WHEN va_vattype = 'P' THEN va_vatval ELSE 0 END) AS input_total,
        COUNT(*) AS total_records
      FROM zvtran WITH (NOLOCK)
      WHERE va_done = 0
    `));
        const uncommittedOutput = Number(totalUncRows?.[0]?.output_total ?? 0);
        const uncommittedInput = Number(totalUncRows?.[0]?.input_total ?? 0);
        const uncommittedNet = uncommittedOutput - uncommittedInput;
        const uncommittedCount = Number(totalUncRows?.[0]?.total_records ?? 0);
        let nlTotal = 0;
        let nlCount = 0;
        for (const acnt of vatNominals) {
            const sumRows = (await db.raw('SELECT SUM(nt_value) AS total, COUNT(*) AS cnt FROM ntran WITH (NOLOCK) WHERE nt_acnt = ?', [acnt]));
            const r = sumRows?.[0];
            if (r) {
                nlTotal += Number(r.total ?? 0);
                nlCount += Number(r.cnt ?? 0);
            }
        }
        const nlBalance = -nlTotal; // VAT liability is typically credit
        const variance = uncommittedNet - nlBalance;
        const varianceExplanation = [];
        if (Math.abs(variance) > 1) {
            if (variance > 0) {
                varianceExplanation.push(`Uncommitted VAT is £${formatGbp(variance)} MORE than nominal balance`);
                varianceExplanation.push('Possible causes: VAT transactions not posted to nominal, or nominal entries reversed');
            }
            else {
                varianceExplanation.push(`Uncommitted VAT is £${formatGbp(Math.abs(variance))} LESS than nominal balance`);
                varianceExplanation.push('Possible causes: Nominal entries without zvtran records, or VAT returns processed but marked done');
            }
        }
        return {
            success: true,
            vat_nominal_accounts: vatNominals,
            analysis: {
                uncommitted_by_period: uncommittedByPeriod,
                nominal_by_period: nominalByPeriod,
                largest_uncommitted: largestUncommitted,
                ...accountSpecificEntries,
            },
            summary: {
                uncommitted_vat: {
                    output: r2(uncommittedOutput),
                    input: r2(uncommittedInput),
                    net: r2(uncommittedNet),
                    record_count: uncommittedCount,
                },
                nominal_balance: {
                    total: r2(nlBalance),
                    record_count: nlCount,
                },
                variance: r2(variance),
                variance_explanation: varianceExplanation,
            },
        };
    }
    catch (err) {
        return { success: false, error: err?.message ?? String(err) };
    }
}
//# sourceMappingURL=vat-variance-drilldown.js.map
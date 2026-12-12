import { AdvisoryReport, DatasetProfile } from '../types/analytics';
import { formatFileSize, formatNumber } from './dataProfiler';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMarkdownReport(
  profile: DatasetProfile,
  report: AdvisoryReport | null
): string {
  const lines: string[] = [];
  const generatedDate = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  lines.push(`# AI-Powered Data Analytics Advisory Report`);
  lines.push(`**Dataset:** \`${profile.fileName}\`  `);
  lines.push(`**Generated:** ${generatedDate}  `);
  lines.push('');

  lines.push(`## 1. Data Health Summary`);
  lines.push(`- **Total Rows:** ${profile.totalRows.toLocaleString()}`);
  lines.push(`- **Total Columns:** ${profile.totalColumns}`);
  lines.push(`- **Data Health Score:** ${profile.dataHealthScore}%`);
  lines.push(
    `- **Missing Cells:** ${profile.totalMissingCells.toLocaleString()} (${(100 - profile.completenessPct).toFixed(1)}% missing)`
  );
  lines.push(
    `- **Duplicate Rows:** ${profile.duplicateRowCount.toLocaleString()} (${profile.duplicateRowPct}%)`
  );
  lines.push(`- **File Size:** ${formatFileSize(profile.fileSizeBytes)} (${profile.fileFormat})`);
  lines.push('');

  lines.push(`### Column Explorer`);
  lines.push(`| Column | Type | Missing % | Unique | Stats | Sample Values |`);
  lines.push(`| --- | --- | ---: | ---: | --- | --- |`);

  for (const col of profile.columns) {
    let statsSummary = '—';
    if (col.numericStats) {
      statsSummary = `Min ${formatNumber(col.numericStats.min)} · Mean ${formatNumber(col.numericStats.mean)} · Max ${formatNumber(col.numericStats.max)}`;
    } else if (col.topCategories?.length) {
      statsSummary = col.topCategories
        .slice(0, 2)
        .map((c) => `${c.value} (${c.percentage}%)`)
        .join(', ');
    } else if (col.dateStats) {
      statsSummary = `${col.dateStats.minDate} to ${col.dateStats.maxDate}`;
    } else if (col.textStats) {
      statsSummary = `Avg ${col.textStats.avgLength} chars`;
    }

    const samples = col.sampleValues.slice(0, 3).join(', ') || '—';
    lines.push(
      `| \`${col.name}\` | ${col.inferredType} | ${col.missingPct}% | ${col.uniqueCount} | ${statsSummary.replace(/\|/g, '/')} | ${samples.replace(/\|/g, '/')} |`
    );
  }
  lines.push('');

  if (!report) {
    lines.push(`> AI recommendations were not yet generated when this report was exported.`);
    return lines.join('\n');
  }

  lines.push(`## 2. Executive Overview`);
  lines.push(report.datasetSummary);
  lines.push('');

  lines.push(`## 3. Data Cleanup & Prep`);
  for (const item of report.dataQuality) {
    lines.push(
      `- **[${item.severity}] (${item.affectedColumns.join(', ')}):** ${item.issue} — *Fix:* ${item.fixStep}`
    );
  }
  lines.push('');

  lines.push(`## 4. Business Goals & Ranked ML Models`);
  for (let i = 0; i < report.analyticalObjectives.length; i++) {
    const obj = report.analyticalObjectives[i];
    const rec = report.algorithmRecommendations[i];
    lines.push(`### Goal ${i + 1}: ${obj.goalTitle} (${obj.problemType})`);
    lines.push(`- **Business Question:** ${obj.businessQuestion}`);
    lines.push(`- **What to Predict (Target):** \`${obj.targetVariable}\``);
    lines.push(
      `- **Key Factors to Use (Inputs):** ${obj.inputVariables.map((f) => `\`${f}\``).join(', ')}`
    );
    lines.push('');

    if (rec) {
      const sortedAlgos = [...rec.rankedAlgorithms].sort((a, b) => a.rank - b.rank);
      for (const algo of sortedAlgos) {
        lines.push(`#### #${algo.rank}${algo.rank === 1 ? ' Recommended' : ''}: ${algo.algorithmName} (${algo.fitLabel})`);
        for (const bullet of algo.whyItFits) {
          lines.push(`- ${bullet}`);
        }
        lines.push(`- **Pros:** ${algo.pros}`);
        lines.push(`- **Cons:** ${algo.cons}`);
        lines.push('');
      }
    }
  }

  lines.push(`## 5. Statistical Checks & Impact`);
  for (const tech of report.statisticalTechniques) {
    lines.push(`### ${tech.techniqueName}`);
    lines.push(`- **Columns:** ${tech.columnsToAnalyze.map((c) => `\`${c}\``).join(', ')}`);
    lines.push(`- **Insight Gained:** ${tech.insightGained}`);
    lines.push('');
  }

  lines.push(`### Real-World Applications`);
  for (const app of report.businessImpactAndRisks.applications) {
    lines.push(`- ${app}`);
  }
  lines.push('');

  lines.push(`### Expected Outcomes`);
  for (const outcome of report.businessImpactAndRisks.expectedOutcomes) {
    lines.push(`- ${outcome}`);
  }
  lines.push('');

  lines.push(`### Limitations & Risks`);
  for (const risk of report.businessImpactAndRisks.limitationsAndRisks) {
    lines.push(`- ${risk}`);
  }

  return lines.join('\n');
}

export function downloadMarkdownReport(
  profile: DatasetProfile,
  report: AdvisoryReport | null
) {
  const markdown = buildMarkdownReport(profile, report);
  const baseName = profile.fileName.replace(/\.[^/.]+$/, '');
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${baseName}_advisory_report.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadHtmlReport(
  profile: DatasetProfile,
  report: AdvisoryReport | null
) {
  const generatedDate = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const baseName = profile.fileName.replace(/\.[^/.]+$/, '');

  const schemaRows = profile.columns
    .map((col) => {
      let stats = '—';
      if (col.numericStats) {
        stats = `Min ${formatNumber(col.numericStats.min)} · Mean ${formatNumber(col.numericStats.mean)} · Max ${formatNumber(col.numericStats.max)}`;
      } else if (col.topCategories?.length) {
        stats = col.topCategories
          .slice(0, 2)
          .map((c) => `${c.value} (${c.percentage}%)`)
          .join(', ');
      } else if (col.dateStats) {
        stats = `${col.dateStats.minDate} to ${col.dateStats.maxDate}`;
      } else if (col.textStats) {
        stats = `Avg ${col.textStats.avgLength} chars`;
      }
      return `<tr>
        <td><code>${escapeHtml(col.name)}</code></td>
        <td>${escapeHtml(col.inferredType)}</td>
        <td class="num">${col.missingPct}%</td>
        <td class="num">${col.uniqueCount}</td>
        <td>${escapeHtml(stats)}</td>
        <td>${escapeHtml(col.sampleValues.slice(0, 3).join(', ') || '—')}</td>
      </tr>`;
    })
    .join('');

  const aiHtml = report
    ? `
    <section>
      <h2>2. Executive Overview</h2>
      <p>${escapeHtml(report.datasetSummary)}</p>
    </section>

    <section>
      <h2>3. Data Cleanup &amp; Prep</h2>
      ${report.dataQuality
        .map(
          (item) => `<div class="block">
        <div class="block-head"><strong>[${escapeHtml(item.severity)}]</strong> ${item.affectedColumns.map((c) => `<code>${escapeHtml(c)}</code>`).join(', ')}</div>
        <p><strong>Issue:</strong> ${escapeHtml(item.issue)}</p>
        <p><strong>Fix:</strong> ${escapeHtml(item.fixStep)}</p>
      </div>`
        )
        .join('')}
    </section>

    <section>
      <h2>4. Business Goals &amp; Ranked ML Models</h2>
      ${report.analyticalObjectives
        .map((obj, idx) => {
          const rec = report.algorithmRecommendations[idx];
          const sorted = rec ? [...rec.rankedAlgorithms].sort((a, b) => a.rank - b.rank) : [];
          return `<div class="objective">
            <h3>Goal ${idx + 1}: ${escapeHtml(obj.goalTitle)} (${escapeHtml(obj.problemType)})</h3>
            <p>${escapeHtml(obj.businessQuestion)}</p>
            <p class="meta">Target: <code>${escapeHtml(obj.targetVariable)}</code> · Key Factors: ${obj.inputVariables.map((f) => `<code>${escapeHtml(f)}</code>`).join(', ')}</p>
            ${sorted
              .map(
                (algo) => `<div class="algo ${algo.rank === 1 ? 'rank1' : ''}">
                <div class="block-head"><strong>#${algo.rank}${algo.rank === 1 ? ' Recommended' : ''}: ${escapeHtml(algo.algorithmName)}</strong> · ${escapeHtml(algo.fitLabel)}</div>
                <ul>${algo.whyItFits.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
                <p class="meta"><strong>Pros:</strong> ${escapeHtml(algo.pros)} · <strong>Cons:</strong> ${escapeHtml(algo.cons)}</p>
              </div>`
              )
              .join('')}
          </div>`;
        })
        .join('')}
    </section>

    <section>
      <h2>5. Statistical Checks &amp; Business Impact</h2>
      ${report.statisticalTechniques
        .map(
          (t) => `<div class="block">
          <div class="block-head"><strong>${escapeHtml(t.techniqueName)}</strong> (${t.columnsToAnalyze.map((c) => `<code>${escapeHtml(c)}</code>`).join(', ')})</div>
          <p>${escapeHtml(t.insightGained)}</p>
        </div>`
        )
        .join('')}
      <h3>Real-World Applications</h3>
      <ul>${report.businessImpactAndRisks.applications.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
      <h3>Expected Outcomes</h3>
      <ul>${report.businessImpactAndRisks.expectedOutcomes.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>
      <h3>Limitations &amp; Risks</h3>
      <ul>${report.businessImpactAndRisks.limitationsAndRisks.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
    </section>
  `
    : `<section><p>AI recommendations were not yet generated at export time.</p></section>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Analytics Advisory Report — ${escapeHtml(profile.fileName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #fff; max-width: 980px; margin: 0 auto; padding: 36px 28px; line-height: 1.55; }
    h1 { font-size: 26px; margin: 0 0 6px; }
    h2 { font-size: 18px; margin: 32px 0 12px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
    h3 { font-size: 15px; margin: 16px 0 8px; }
    p { margin: 6px 0; font-size: 14px; }
    .meta { color: #475569; font-size: 13px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0 24px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; }
    .kpi-label { font-size: 12px; color: #64748b; }
    .kpi-value { font-size: 20px; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin: 12px 0 24px; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    code { font-family: ui-monospace, Menlo, monospace; font-size: 12px; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
    .block, .algo { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin: 10px 0; }
    .algo.rank1 { background: #eff6ff; border-color: #bfdbfe; }
    .block-head { font-size: 13.5px; margin-bottom: 6px; }
    ul { padding-left: 20px; margin: 8px 0; font-size: 14px; }
    li { margin-bottom: 6px; }
  </style>
</head>
<body>
  <h1>AI-Powered Data Analytics Advisory Report</h1>
  <p class="meta">Dataset: <code>${escapeHtml(profile.fileName)}</code> · Generated: ${escapeHtml(generatedDate)}</p>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Rows</div><div class="kpi-value">${profile.totalRows.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Columns</div><div class="kpi-value">${profile.totalColumns}</div></div>
    <div class="kpi"><div class="kpi-label">Data Health Score</div><div class="kpi-value">${profile.dataHealthScore}%</div></div>
    <div class="kpi"><div class="kpi-label">Missing Cells</div><div class="kpi-value">${profile.totalMissingCells.toLocaleString()}</div></div>
  </div>
  <h2>1. Column Explorer</h2>
  <table>
    <thead><tr><th>Column</th><th>Type</th><th class="num">Missing %</th><th class="num">Unique</th><th>Stats</th><th>Sample Values</th></tr></thead>
    <tbody>${schemaRows}</tbody>
  </table>
  ${aiHtml}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${baseName}_advisory_report.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

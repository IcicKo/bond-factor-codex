const state = {
  data: null
};

const els = {
  dashboard: document.getElementById("dashboard"),
  topNav: document.getElementById("topNav"),
  periodLabel: document.getElementById("periodLabel"),
  footerMeta: document.getElementById("footerMeta"),
  printBtn: document.getElementById("printBtn")
};

init();

async function init() {
  state.data = await loadDashboardData();
  els.periodLabel.textContent = `${state.data.metadata.period} · ${state.data.metadata.asOf}`;
  els.footerMeta.textContent = `${state.data.metadata.institution} · 数据截至 ${state.data.metadata.asOf}`;
  els.printBtn.addEventListener("click", () => window.print());
  renderNavigation();
  renderDashboard();
}

async function loadDashboardData() {
  const response = await fetch("./data.json");
  if (!response.ok) throw new Error(`Unable to load data.json: ${response.status}`);
  return response.json();
}

function renderNavigation() {
  els.topNav.innerHTML = state.data.navigation
    .map((item) => `<a href="#${item.id}">${escapeHtml(item.label)}</a>`)
    .join("");
}

function renderDashboard() {
  const data = state.data;
  els.dashboard.innerHTML = `
    ${renderHero()}
    ${renderMainFactorBoard()}
    ${renderMacroSection()}
    ${renderRatesSection()}
    ${renderInflationSection()}
    ${renderCreditSection()}
    ${renderRegionalSection()}
    ${renderFactorSection()}
    ${renderMatrixSection()}
    ${renderRiskSection()}
  `;
}

function renderHero() {
  const { metadata, headlineMetrics, macroThesis } = state.data;
  return `<section class="hero-report">
    <div class="hero-stripe" aria-hidden="true"></div>
    <div class="eyebrow">FIXED INCOME REGIONAL RELATIVE VALUE</div>
    <h1>${escapeHtml(metadata.title)}</h1>
    <p class="hero-subtitle">${escapeHtml(metadata.subtitle)}</p>
    <div class="scope-row">
      <span>${escapeHtml(metadata.period)}</span>
      <span>覆盖地区：${escapeHtml(metadata.scope)}</span>
      <span>截至：${escapeHtml(metadata.asOf)}</span>
    </div>
    <div class="core-view">
      <b>核心观点</b>
      <span>${escapeHtml(metadata.coreView)}</span>
    </div>
    <div class="headline-grid">
      ${headlineMetrics.map((metric) => `<article class="headline-card">
        <span>${escapeHtml(metric.label)}</span>
        <strong>${escapeHtml(metric.value)}</strong>
        <p>${escapeHtml(metric.detail)}</p>
      </article>`).join("")}
    </div>
    <div class="thesis-strip">
      ${macroThesis.map((text, index) => `<p><b>${index + 1}</b>${escapeHtml(text)}</p>`).join("")}
    </div>
  </section>`;
}

function renderMainFactorBoard() {
  const { factorBoard } = state.data;
  const grouped = groupBy(factorBoard.factors, "category");
  return section("scoreboard", "主图因子看板", "先把全部因子和打分放在一张主图里；后续宏观、利率、通胀、利差和地区图表用于解释这些分数。", `
    <div class="main-factor-layout">
      <aside class="summary-score-card">
        <span>综合固定收益观点</span>
        <strong>${formatScore(factorBoard.summary.score)}</strong>
        <b>${escapeHtml(factorBoard.summary.label)}</b>
        <p>${escapeHtml(factorBoard.summary.message)}</p>
        <div class="score-legend">
          ${factorBoard.scale.map((item) => `<span><i class="${scoreTone(item.score)}">${formatScore(item.score)}</i>${escapeHtml(item.label)}</span>`).join("")}
        </div>
      </aside>
      <div class="main-factor-grid">
        ${Object.entries(grouped).map(([category, factors]) => `<article class="factor-group-panel">
          <h3>${escapeHtml(category)}</h3>
          <div class="main-factor-list">
            ${factors.map((factor) => renderMainFactorRow(factor)).join("")}
          </div>
        </article>`).join("")}
      </div>
    </div>
  `);
}

function renderMainFactorRow(factor) {
  return `<div class="main-factor-row">
    <div class="main-factor-copy">
      <b>${escapeHtml(factor.name)}</b>
      <span>${escapeHtml(factor.direction)}</span>
      <p>${escapeHtml(factor.interpretation)}</p>
    </div>
    <div class="main-factor-score">
      ${scoreBar(factor.score)}
      <strong class="${scoreTone(factor.score)}">${formatScore(factor.score)}</strong>
    </div>
  </div>`;
}

function renderMacroSection() {
  const { charts } = state.data;
  return section("macro", "宏观状态先行", "先判断增长、通胀和央行政策的方向，再讨论债券因子。", `
    <div class="chart-grid two">
      ${chartPanel(charts.growth, lineChart(charts.growth))}
      ${chartPanel(charts.pmi, groupedBarChart(charts.pmi))}
      ${chartPanel(charts.policy, lineChart(charts.policy))}
      <article class="insight-panel">
        <h3>本区块结论</h3>
        <p>宏观不是直接给因子分，而是提供后续判断的证据：增长放缓支持久期，通胀粘性限制仓位，政策分化打开地区相对价值。</p>
        <ul>
          <li>美国：增长降温但未衰退，利率高位支持国债。</li>
          <li>德国/欧洲：通胀接近目标，政策宽松路径更清晰。</li>
          <li>英国：收益率高，但通胀粘性仍是约束。</li>
          <li>日本：政策正常化改变 JGB 风险收益。</li>
        </ul>
      </article>
    </div>
  `);
}

function renderRatesSection() {
  const { charts, sovereignTable } = state.data;
  return section("rates", "利率水平与曲线", "债券吸引力首先来自收益率、实际利率和曲线形态，而不是先验因子分。", `
    <div class="chart-grid two">
      ${chartPanel(charts.yieldCurves, lineChart(charts.yieldCurves))}
      ${renderSovereignTable(sovereignTable)}
    </div>
    <div class="mini-grid">
      ${sovereignTable.map((row) => renderYieldCard(row)).join("")}
    </div>
  `);
}

function renderInflationSection() {
  const { charts, sovereignTable } = state.data;
  const realRateChart = {
    title: "10Y 实际利率比较",
    subtitle: "实际利率越高，久期估值缓冲越强",
    labels: sovereignTable.map((row) => row.region),
    series: [{ name: "10Y real yield", color: "#004B5D", values: sovereignTable.map((row) => row.real10y) }],
    reference: 0
  };
  return section("inflation", "通胀与实际利率", "名义收益率需要拆成通胀预期与实际利率；通胀粘性决定久期仓位能不能放大。", `
    <div class="chart-grid two">
      ${chartPanel(charts.inflation, lineChart(charts.inflation))}
      ${chartPanel(realRateChart, groupedBarChart(realRateChart))}
    </div>
  `);
}

function renderCreditSection() {
  const { charts, spreadPercentiles } = state.data;
  return section("credit", "信用利差与信用周期", "补上核心分析：信用债是否值得买，要同时看利差估值、总收益率和信用周期。", `
    <div class="chart-grid two">
      ${chartPanel(charts.creditSpreads, lineChart(charts.creditSpreads))}
      ${chartPanel(charts.allInYield, stackedBarChart(charts.allInYield))}
    </div>
    <div class="chart-grid two">
      ${renderSpreadTable(spreadPercentiles)}
      ${chartPanel(charts.creditCycle, horizontalBarChart(charts.creditCycle))}
    </div>
  `);
}

function renderRegionalSection() {
  return section("regional", "地区相对价值", "地区比较不是只比收益率，而是同时比久期、曲线、通胀、信用、对冲与流动性。", `
    ${renderRegionalHeatmap()}
  `);
}

function renderFactorSection() {
  const { factorSynthesis } = state.data;
  return section("factors", "因子归纳：由图表推导，不是入口", "前面图表构成证据链，因子打分只在这里作为归纳结果出现。", `
    <div class="factor-grid">
      ${factorSynthesis.map((factor) => `<article class="factor-card">
        <div>
          <span>${escapeHtml(factor.factor)}</span>
          ${scoreBar(factor.score)}
        </div>
        <p>${escapeHtml(factor.evidence)}</p>
        <small>证据来源：${escapeHtml(factor.sourceCharts)}</small>
      </article>`).join("")}
    </div>
  `);
}

function renderMatrixSection() {
  const { bondMatrix, finalViews } = state.data;
  return section("matrix", "地区 × 债券类型观点矩阵", "从分析框架落到各地区债券赛道：政府债、通胀债、IG、HY/高 beta 信用和现金。", `
    ${renderBondMatrix(bondMatrix)}
    <div class="view-columns">
      ${viewColumn("看好", finalViews.overweight, "positive")}
      ${viewColumn("中性", finalViews.neutral, "neutral")}
      ${viewColumn("回避", finalViews.underweight, "negative")}
    </div>
  `);
}

function renderRiskSection() {
  const { risks, metadata } = state.data;
  return section("risks", "风险情景与使用说明", "完整框架必须保留反方观点，避免把 dashboard 变成单向结论。", `
    <div class="risk-grid">
      ${risks.map((risk) => `<article class="risk-card">
        <span>Risk</span>
        <h3>${escapeHtml(risk.title)}</h3>
        <p>${escapeHtml(risk.body)}</p>
      </article>`).join("")}
    </div>
    <div class="disclaimer-box">
      <b>使用说明</b>
      <p>${escapeHtml(metadata.disclaimer)}</p>
    </div>
  `);
}

function section(id, title, subtitle, body) {
  return `<section id="${id}" class="report-section">
    <div class="section-head">
      <div>
        <span class="eyebrow">${id.toUpperCase()}</span>
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(subtitle)}</p>
      </div>
    </div>
    ${body}
  </section>`;
}

function chartPanel(chart, svg) {
  return `<article class="chart-panel">
    <h3>${escapeHtml(chart.title)}</h3>
    <p>${escapeHtml(chart.subtitle || "")}</p>
    ${svg}
  </article>`;
}

function renderSovereignTable(rows) {
  return `<article class="table-panel">
    <h3>主权收益率与曲线读数</h3>
    <table>
      <thead>
        <tr>
          <th>地区</th><th>2Y</th><th>10Y</th><th>30Y</th><th>2s10s</th><th>10Y分位</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => `<tr>
          <td>${escapeHtml(row.region)}</td>
          <td>${row.yield2y.toFixed(2)}%</td>
          <td>${row.yield10y.toFixed(2)}%</td>
          <td>${row.yield30y.toFixed(2)}%</td>
          <td>${row.curve2s10s}bp</td>
          <td>${row.yieldPercentile}%</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </article>`;
}

function renderYieldCard(row) {
  return `<article class="yield-card">
    <div>
      <strong>${escapeHtml(row.region)}</strong>
      <span>${escapeHtml(row.policy)}</span>
    </div>
    <b>${row.yield10y.toFixed(2)}%</b>
    <p>${escapeHtml(row.read)}</p>
  </article>`;
}

function renderSpreadTable(rows) {
  return `<article class="table-panel">
    <h3>信用利差历史分位</h3>
    <table>
      <thead>
        <tr><th>市场</th><th>当前利差</th><th>分位</th><th>总收益率</th><th>解释</th></tr>
      </thead>
      <tbody>
        ${rows.map((row) => `<tr>
          <td>${escapeHtml(row.market)}</td>
          <td>${row.current}bp</td>
          <td><span class="pct-chip ${pctClass(row.percentile)}">${row.percentile}%</span></td>
          <td>${row.allInYield.toFixed(2)}%</td>
          <td>${escapeHtml(row.view)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </article>`;
}

function renderRegionalHeatmap() {
  const rows = state.data.regionalValue;
  const columns = [
    ["duration", "久期"],
    ["curve", "曲线"],
    ["inflation", "通胀"],
    ["credit", "信用"],
    ["fxHedge", "FX/对冲"],
    ["liquidity", "流动性"],
    ["total", "合计"]
  ];
  return `<article class="heatmap-panel">
    <table class="heatmap">
      <thead>
        <tr>
          <th>地区</th>
          ${columns.map(([, label]) => `<th>${label}</th>`).join("")}
          <th>投资含义</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => `<tr>
          <td><b>${escapeHtml(row.region)}</b></td>
          ${columns.map(([key]) => `<td><span class="heat ${heatClass(row[key])}">${formatScore(row[key])}</span></td>`).join("")}
          <td>${escapeHtml(row.view)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </article>`;
}

function renderBondMatrix(rows) {
  const fields = [
    ["government", "政府债"],
    ["linker", "通胀债"],
    ["ig", "IG"],
    ["hy", "HY/高 beta"],
    ["cash", "现金/短债"]
  ];
  return `<article class="table-panel matrix-panel">
    <table>
      <thead>
        <tr>
          <th>地区</th>
          ${fields.map(([, label]) => `<th>${label}</th>`).join("")}
          <th>理由</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map((row) => `<tr>
          <td><b>${escapeHtml(row.region)}</b></td>
          ${fields.map(([key]) => `<td>${viewPill(row[key])}</td>`).join("")}
          <td>${escapeHtml(row.rationale)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </article>`;
}

function viewColumn(title, items, tone) {
  return `<article class="view-column ${tone}">
    <h3>${escapeHtml(title)}</h3>
    <ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
  </article>`;
}

function viewPill(text) {
  const tone = text.includes("看好") ? "positive" : text.includes("回避") || text.includes("低配") ? "negative" : "neutral";
  return `<span class="view-pill ${tone}">${escapeHtml(text)}</span>`;
}

function scoreTone(score) {
  if (score > 0) return "positive";
  if (score < 0) return "negative";
  return "neutral";
}

function scoreBar(score) {
  const left = ((score + 2) / 4) * 100;
  return `<div class="score-track">
    <i></i>
    <b class="${score > 0 ? "positive" : score < 0 ? "negative" : "neutral"}" style="left:${left}%">${formatScore(score)}</b>
  </div>`;
}

function lineChart(chart) {
  const width = 820;
  const height = 330;
  const margin = { top: 20, right: 24, bottom: 58, left: 54 };
  const all = chart.series.flatMap((series) => series.values);
  const min = Math.min(chart.reference ?? Infinity, ...all);
  const max = Math.max(chart.reference ?? -Infinity, ...all);
  const yMin = Math.floor((min - Math.abs(max - min) * 0.08) * 10) / 10;
  const yMax = Math.ceil((max + Math.abs(max - min) * 0.08) * 10) / 10;
  const x = (index) => margin.left + (index / Math.max(1, chart.labels.length - 1)) * (width - margin.left - margin.right);
  const y = (value) => height - margin.bottom - ((value - yMin) / Math.max(1, yMax - yMin)) * (height - margin.top - margin.bottom);
  const grid = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const gy = margin.top + ratio * (height - margin.top - margin.bottom);
    return `<line x1="${margin.left}" y1="${gy}" x2="${width - margin.right}" y2="${gy}" />`;
  }).join("");
  const paths = chart.series.map((series) => {
    const points = series.values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
    return `<polyline points="${points}" fill="none" stroke="${series.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`;
  }).join("");
  const reference = Number.isFinite(chart.reference)
    ? `<line class="reference" x1="${margin.left}" y1="${y(chart.reference)}" x2="${width - margin.right}" y2="${y(chart.reference)}" />`
    : "";
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <g class="grid">${grid}</g>
    ${reference}
    ${paths}
    ${axisLabels(chart, x, y, width, height, margin, yMin, yMax)}
    ${legend(chart.series, margin.left, height - 24)}
  </svg>`;
}

function groupedBarChart(chart) {
  const width = 820;
  const height = 330;
  const margin = { top: 20, right: 24, bottom: 58, left: 54 };
  const all = chart.series.flatMap((series) => series.values);
  const min = Math.min(chart.reference ?? 0, ...all);
  const max = Math.max(chart.reference ?? 0, ...all);
  const yMin = Math.floor((min - Math.abs(max - min) * 0.08) * 10) / 10;
  const yMax = Math.ceil((max + Math.abs(max - min) * 0.08) * 10) / 10;
  const y = (value) => height - margin.bottom - ((value - yMin) / Math.max(1, yMax - yMin)) * (height - margin.top - margin.bottom);
  const plotWidth = width - margin.left - margin.right;
  const groupWidth = plotWidth / chart.labels.length;
  const barWidth = Math.min(28, groupWidth / (chart.series.length + 1));
  const baselineValue = yMin < 0 && yMax > 0 ? 0 : yMin;
  const baselineY = y(baselineValue);
  const bars = chart.series.map((series, sIndex) => series.values.map((value, index) => {
    const bx = margin.left + index * groupWidth + groupWidth / 2 - (barWidth * chart.series.length) / 2 + sIndex * barWidth;
    const by = Math.min(y(value), baselineY);
    const bh = Math.max(2, Math.abs(y(value) - baselineY));
    return `<rect x="${bx}" y="${by}" width="${barWidth * 0.82}" height="${bh}" rx="2" fill="${series.color}" />`;
  }).join("")).join("");
  const reference = Number.isFinite(chart.reference)
    ? `<line class="reference" x1="${margin.left}" y1="${y(chart.reference)}" x2="${width - margin.right}" y2="${y(chart.reference)}" />`
    : "";
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <g class="grid">${gridLines(width, height, margin)}</g>
    ${reference}
    ${bars}
    ${axisLabels(chart, (index) => margin.left + index * groupWidth + groupWidth / 2, y, width, height, margin, yMin, yMax)}
    ${legend(chart.series, margin.left, height - 24)}
  </svg>`;
}

function stackedBarChart(chart) {
  const width = 820;
  const height = 330;
  const margin = { top: 20, right: 24, bottom: 64, left: 54 };
  const totals = chart.labels.map((_, index) => chart.series.reduce((sum, series) => sum + series.values[index], 0));
  const max = Math.max(...totals);
  const yMin = 0;
  const yMax = Math.ceil(max * 1.12);
  const y = (value) => height - margin.bottom - ((value - yMin) / Math.max(1, yMax - yMin)) * (height - margin.top - margin.bottom);
  const plotWidth = width - margin.left - margin.right;
  const groupWidth = plotWidth / chart.labels.length;
  const barWidth = Math.min(42, groupWidth * 0.5);
  const bars = chart.labels.map((_, index) => {
    let acc = 0;
    return chart.series.map((series) => {
      const value = series.values[index];
      const yTop = y(acc + value);
      const yBottom = y(acc);
      const rect = `<rect x="${margin.left + index * groupWidth + groupWidth / 2 - barWidth / 2}" y="${yTop}" width="${barWidth}" height="${Math.max(2, yBottom - yTop)}" fill="${series.color}" />`;
      acc += value;
      return rect;
    }).join("");
  }).join("");
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <g class="grid">${gridLines(width, height, margin)}</g>
    ${bars}
    ${axisLabels(chart, (index) => margin.left + index * groupWidth + groupWidth / 2, y, width, height, margin, yMin, yMax)}
    ${legend(chart.series, margin.left, height - 24)}
  </svg>`;
}

function horizontalBarChart(chart) {
  const width = 820;
  const height = 330;
  const margin = { top: 22, right: 34, bottom: 34, left: 170 };
  const max = 100;
  const rowHeight = (height - margin.top - margin.bottom) / chart.labels.length;
  const series = chart.series[0];
  const bars = chart.labels.map((label, index) => {
    const value = series.values[index];
    const y = margin.top + index * rowHeight + rowHeight * 0.2;
    const w = ((width - margin.left - margin.right) * value) / max;
    return `<text x="${margin.left - 12}" y="${y + rowHeight * 0.42}" text-anchor="end">${escapeHtml(label)}</text>
      <rect x="${margin.left}" y="${y}" width="${w}" height="${rowHeight * 0.52}" rx="3" fill="${series.color}" />
      <text x="${margin.left + w + 8}" y="${y + rowHeight * 0.42}">${value}</text>`;
  }).join("");
  const referenceX = margin.left + ((width - margin.left - margin.right) * (chart.reference || 50)) / max;
  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <line class="reference" x1="${referenceX}" y1="${margin.top}" x2="${referenceX}" y2="${height - margin.bottom}" />
    <g class="horizontal-bars">${bars}</g>
  </svg>`;
}

function axisLabels(chart, x, y, width, height, margin, yMin, yMax) {
  const step = Math.max(1, Math.ceil(chart.labels.length / 6));
  const xLabels = chart.labels.map((label, index) => {
    if (index !== 0 && index !== chart.labels.length - 1 && index % step !== 0) return "";
    return `<text x="${x(index)}" y="${height - margin.bottom + 24}" text-anchor="middle">${escapeHtml(label)}</text>`;
  }).join("");
  const yLabels = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const value = yMax - ratio * (yMax - yMin);
    return `<text x="${margin.left - 10}" y="${margin.top + ratio * (height - margin.top - margin.bottom) + 4}" text-anchor="end">${formatNumber(value)}${chart.unit || ""}</text>`;
  }).join("");
  return `<g class="axis-labels">${xLabels}${yLabels}</g>`;
}

function gridLines(width, height, margin) {
  return [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = margin.top + ratio * (height - margin.top - margin.bottom);
    return `<line x1="${margin.left}" y1="${y}" x2="${width - margin.right}" y2="${y}" />`;
  }).join("");
}

function legend(series, x, y) {
  let offset = 0;
  return `<g class="legend" transform="translate(${x}, ${y})">
    ${series.map((item) => {
      const textWidth = item.name.length * 12 + 30;
      const node = `<g transform="translate(${offset}, 0)">
        <rect width="12" height="12" fill="${item.color}" />
        <text x="18" y="11">${escapeHtml(item.name)}</text>
      </g>`;
      offset += textWidth;
      return node;
    }).join("")}
  </g>`;
}

function pctClass(value) {
  if (value <= 25) return "tight";
  if (value >= 75) return "wide";
  return "mid";
}

function heatClass(value) {
  if (value >= 4) return "strong-pos";
  if (value >= 1) return "pos";
  if (value <= -1) return "neg";
  return "mid";
}

function formatScore(value) {
  return value > 0 ? `+${value}` : `${value}`;
}

function formatNumber(value) {
  if (Math.abs(value) >= 10) return Math.round(value).toString();
  return value.toFixed(1);
}

function groupBy(items, key) {
  return items.reduce((groups, item) => {
    const group = item[key];
    groups[group] = groups[group] || [];
    groups[group].push(item);
    return groups;
  }, {});
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

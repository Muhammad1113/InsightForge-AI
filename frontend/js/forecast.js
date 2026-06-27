// ============================================================
// SALES FORECAST — Page Logic
// ============================================================

const slider = document.getElementById('periodsSlider');
const periodsValue = document.getElementById('periodsValue');
const forecastBtn = document.getElementById('forecastBtn');
const errorZone = document.getElementById('errorZone');
const summaryZone = document.getElementById('summaryZone');
const chartZone = document.getElementById('chartZone');
const resultsZone = document.getElementById('resultsZone');

slider.addEventListener('input', () => {
  periodsValue.textContent = `${slider.value} month${slider.value > 1 ? 's' : ''}`;
});

forecastBtn.addEventListener('click', runForecast);

async function runForecast() {
  const periods = parseInt(slider.value);

  forecastBtn.disabled = true;
  document.getElementById('forecastBtnText').innerHTML = `<span class="spinner"></span>`;
  errorZone.innerHTML = '';

  let data = null;
  let requestFailed = false;
  let networkError = false;

  try {
    const res = await fetch(`${API_BASE}/predict-forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periods })
    });

    data = await res.json();

    if (!res.ok) {
      requestFailed = true;
    }
  } catch (err) {
    networkError = true;
  }

  if (networkError) {
    showError(`Could not reach the backend. Make sure the API is running at ${API_BASE}.`);
    toast('Could not reach the backend', 'danger');
  } else if (requestFailed) {
    showError((data && data.detail) || 'Something went wrong generating the forecast.');
  } else if (data) {
    renderSummary(data);
    renderChart(data.forecast);
    renderTable(data.forecast);
    toast(`Forecast generated for the next ${periods} months`, 'ok');
  }

  forecastBtn.disabled = false;
  document.getElementById('forecastBtnText').textContent = 'Generate forecast';
}

function showError(msg) {
  errorZone.innerHTML = `
    <div class="error-banner">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      ${msg}
    </div>`;
}

function renderSummary(data) {
  summaryZone.innerHTML = `
    <div class="card-grid grid-3 fade-in" style="margin-bottom: 24px;">
      <div class="stat-card">
        <div class="label">Best month</div>
        <div class="value" style="font-size:20px; color:var(--success);">${data.best_month}</div>
      </div>
      <div class="stat-card">
        <div class="label">Weakest month</div>
        <div class="value" style="font-size:20px; color:var(--warning);">${data.worst_month}</div>
      </div>
      <div class="stat-card">
        <div class="label">Average monthly</div>
        <div class="value mono">${data.avg_monthly.toLocaleString()}</div>
        <div class="delta up">Total: ${data.total_forecast.toLocaleString()}</div>
      </div>
    </div>`;
}

function renderChart(forecast) {
  const w = 900, h = 280, pad = { top: 20, right: 20, bottom: 36, left: 50 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const max = Math.max(...forecast.map(f => f.upper_bound));
  const min = Math.min(...forecast.map(f => f.lower_bound));
  const range = max - min || 1;

  const xStep = innerW / (forecast.length - 1 || 1);

  const yFor = v => pad.top + innerH - ((v - min) / range) * innerH;
  const xFor = i => pad.left + i * xStep;

  const linePoints = forecast.map((f, i) => `${xFor(i)},${yFor(f.predicted)}`).join(' ');
  const bandTop = forecast.map((f, i) => `${xFor(i)},${yFor(f.upper_bound)}`).join(' ');
  const bandBottom = forecast.map((f, i) => `${xFor(i)},${yFor(f.lower_bound)}`).reverse().join(' ');

  const dots = forecast.map((f, i) => `
    <circle cx="${xFor(i)}" cy="${yFor(f.predicted)}" r="3.5" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5">
      <title>${f.month}: ${f.predicted}</title>
    </circle>
  `).join('');

  const labelEvery = Math.ceil(forecast.length / 8);
  const labels = forecast.map((f, i) => {
    if (i % labelEvery !== 0) return '';
    return `<text x="${xFor(i)}" y="${h - 10}" font-size="10.5" fill="var(--text-faint)" text-anchor="middle" font-family="JetBrains Mono">${f.month.split(' ')[0].slice(0,3)} '${f.month.split(' ')[1].slice(2)}</text>`;
  }).join('');

  chartZone.innerHTML = `
    <div class="card fade-in" style="margin-bottom: 24px;">
      <div class="section-title">Forecast trend<span class="tag">with 95% confidence band</span></div>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; display:block;">
        <polygon points="${bandTop} ${bandBottom}" fill="var(--accent)" opacity="0.12"/>
        <polyline points="${linePoints}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
        ${dots}
        ${labels}
      </svg>
    </div>`;
}

function renderTable(forecast) {
  const rows = forecast.map(f => `
    <tr>
      <td>${f.month}</td>
      <td class="mono">${f.predicted.toLocaleString()}</td>
      <td class="mono" style="color:var(--text-dim);">${f.lower_bound.toLocaleString()}</td>
      <td class="mono" style="color:var(--text-dim);">${f.upper_bound.toLocaleString()}</td>
    </tr>
  `).join('');

  resultsZone.innerHTML = `
    <div class="section-title">Month-by-month breakdown</div>
    <div class="table-wrap fade-in">
      <table>
        <thead>
          <tr>
            <th>Month</th>
            <th>Predicted</th>
            <th>Lower bound</th>
            <th>Upper bound</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}
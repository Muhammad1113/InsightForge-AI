// ============================================================
// CHURN PREDICTION — Page Logic (with SHAP detail modal)
// ============================================================

let selectedFile = null;
let lastResults = [];

const dropzone     = document.getElementById('dropzone');
const fileInput     = document.getElementById('fileInput');
const predictBtn    = document.getElementById('predictBtn');
const resetBtn        = document.getElementById('resetBtn');
const fileChipZone    = document.getElementById('fileChipZone');
const errorZone      = document.getElementById('errorZone');
const summaryZone    = document.getElementById('summaryZone');
const resultsZone    = document.getElementById('resultsZone');

dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', e => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

function handleFile(file) {
  if (!file.name.endsWith('.csv')) {
    showError('Only CSV files are supported. Please choose a .csv file.');
    return;
  }
  selectedFile = file;
  fileChipZone.innerHTML = `
    <div class="file-chip">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>
      ${file.name}
    </div>`;
  predictBtn.disabled = false;
  errorZone.innerHTML = '';
}

resetBtn.addEventListener('click', () => {
  selectedFile = null;
  fileChipZone.innerHTML = '';
  fileInput.value = '';
  predictBtn.disabled = true;
  resetBtn.style.display = 'none';
  summaryZone.innerHTML = '';
  resultsZone.innerHTML = '';
  errorZone.innerHTML = '';
  lastResults = [];
});

predictBtn.addEventListener('click', runPrediction);

async function runPrediction() {
  if (!selectedFile) return;

  predictBtn.disabled = true;
  document.getElementById('predictBtnText').innerHTML = `<span class="spinner"></span>`;
  errorZone.innerHTML = '';

  const formData = new FormData();
  formData.append('file', selectedFile);

  let data = null;
  let requestFailed = false;
  let networkError = false;

  try {
    const res = await fetch(`${API_BASE}/predict-churn`, {
      method: 'POST',
      body: formData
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
    showError((data && data.detail) || 'Something went wrong while processing your file.');
  } else if (data) {
    lastResults = data.results;
    renderSummary(data);
    renderTable(data.results);
    resetBtn.style.display = 'inline-flex';
    toast(`Analyzed ${data.total.toLocaleString()} customers successfully`, 'ok');
  }

  resetBtnState();
}

function resetBtnState() {
  predictBtn.disabled = false;
  document.getElementById('predictBtnText').textContent = 'Run prediction';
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
        <div class="label">Total customers analyzed</div>
        <div class="value mono">${data.total.toLocaleString()}</div>
      </div>
      <div class="stat-card">
        <div class="label">Predicted to churn</div>
        <div class="value mono" style="color:var(--danger);">${data.churn_count.toLocaleString()}</div>
        <div class="delta down">${data.churn_rate}% of total</div>
      </div>
      <div class="stat-card">
        <div class="label">Retention rate</div>
        <div class="value mono" style="color:var(--success);">${(100 - data.churn_rate).toFixed(1)}%</div>
        <div class="delta up">Likely to stay</div>
      </div>
    </div>`;
}

function renderTable(results) {
  const rows = results.slice(0, 100).map((r, idx) => `
    <tr class="clickable" onclick="openCustomerDetail(${idx})">
      <td class="mono">#${r.customer_index}</td>
      <td><span class="badge ${r.risk_level.toLowerCase()}">${r.risk_level} risk</span></td>
      <td class="mono">${r.churn_probability}%</td>
      <td>${r.prediction}</td>
      <td>
        ${r.top_reasons.map(reason => `
          <div class="reason-row">
            <span class="dir ${reason.direction === 'increases' ? 'up' : 'down'}">${reason.direction === 'increases' ? '↑' : '↓'}</span>
            <span class="feat">${reason.feature}</span>
          </div>
        `).join('')}
      </td>
      <td>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-faint)" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
      </td>
    </tr>
  `).join('');

  resultsZone.innerHTML = `
    <div class="section-title">
      Customer predictions
      <span class="tag">Showing ${Math.min(results.length, 100)} of ${results.length} &middot; click a row for details</span>
    </div>
    <div class="table-wrap fade-in">
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Risk</th>
            <th>Probability</th>
            <th>Prediction</th>
            <th>Top reasons</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ============================================================
// SHAP DETAIL MODAL
// ============================================================

function openCustomerDetail(idx) {
  const r = lastResults[idx];
  if (!r) return;

  const riskClass = r.risk_level.toLowerCase();
  const riskIconClass = riskClass === 'high' ? 'danger' : riskClass === 'medium' ? 'warning' : 'success';

  const icon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-4.6-7-10.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 7 4.5C19 16.4 12 21 12 21z"/></svg>`;

  // Build SHAP bars — find max abs impact for scaling
  const maxImpact = Math.max(...r.top_reasons.map(x => Math.abs(x.impact)), 0.01);

  const shapBars = r.top_reasons.map(reason => {
    const widthPct = Math.min((Math.abs(reason.impact) / maxImpact) * 48, 48);
    const isUp = reason.direction === 'increases';
    return `
      <div class="shap-bar-row">
        <div class="feat-name">${reason.feature}</div>
        <div class="shap-bar-track">
          <div class="mid-line"></div>
          <div class="shap-bar-fill ${isUp ? 'up' : 'down'}" style="width:${widthPct}%;"></div>
        </div>
        <div class="impact-val ${isUp ? 'up' : 'down'}">${isUp ? '+' : '−'}${Math.abs(reason.impact)}</div>
      </div>`;
  }).join('');

  const html = `
    ${modalHead(icon, `Customer #${r.customer_index}`, `${r.prediction} &middot; ${r.churn_probability}% probability`, riskIconClass)}
    <div class="modal-body">

      <div class="card-grid grid-3" style="margin-bottom: 22px;">
        <div class="stat-card" style="padding:16px;">
          <div class="label">Churn probability</div>
          <div class="value mono" style="font-size:24px;">${r.churn_probability}%</div>
        </div>
        <div class="stat-card" style="padding:16px;">
          <div class="label">Risk level</div>
          <div class="value" style="font-size:20px;"><span class="badge ${riskClass}">${r.risk_level}</span></div>
        </div>
        <div class="stat-card" style="padding:16px;">
          <div class="label">Final prediction</div>
          <div class="value" style="font-size:20px; color:${r.prediction === 'Churn' ? 'var(--danger)' : 'var(--success)'};">${r.prediction}</div>
        </div>
      </div>

      <div class="detail-block">
        <h5>Why this prediction — SHAP feature impact</h5>
        <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:12px; padding:16px;">
          ${shapBars}
        </div>
        <div class="explainer-tag">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>
          Explained using SHAP (SHapley Additive exPlanations) — red bars push risk up, green bars pull it down. Bar length shows how strongly each feature influenced this specific prediction.
        </div>
      </div>

    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Close</button>
    </div>`;

  openModal(html, 'wide');
}
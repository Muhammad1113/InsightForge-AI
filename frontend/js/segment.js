// ============================================================
// SEGMENTATION — Page Logic (with profile detail modal)
// ============================================================

let selectedFile = null;
let lastResults = [];

const dropzone     = document.getElementById('dropzone');
const fileInput     = document.getElementById('fileInput');
const predictBtn    = document.getElementById('predictBtn');
const resetBtn       = document.getElementById('resetBtn');
const fileChipZone   = document.getElementById('fileChipZone');
const errorZone     = document.getElementById('errorZone');
const summaryZone   = document.getElementById('summaryZone');
const chartZone     = document.getElementById('chartZone');
const resultsZone   = document.getElementById('resultsZone');

// Matched by keyword, not exact string — works whether or not
// the backend includes emoji in the segment name (encoding can vary)
const SEGMENT_DEFS = [
  { key: 'Champion',   color: '#3dd68c', label: 'Champions',  desc: 'Long-tenured customers on lean plans with very low churn risk. Low maintenance, highly stable revenue.' },
  { key: 'High Risk',  color: '#ef5350', label: 'High Risk',  desc: 'Newer customers paying high monthly bills — the most likely group to leave soon. Prioritize retention outreach here.' },
  { key: 'New Casual', color: '#5b8def', label: 'New Casual', desc: 'Recently joined, moderate spend, undecided loyalty. Nurture with onboarding and engagement.' },
  { key: 'VIP',        color: '#a78bfa', label: 'VIP Loyal',  desc: 'Your longest-tenured, highest-spending customers. Protect this segment — losing them has the biggest revenue impact.' }
];

function getSegmentDef(segmentName) {
  if (!segmentName) return { color: '#888', label: 'Unknown', desc: '' };
  const found = SEGMENT_DEFS.find(s => segmentName.includes(s.key));
  return found || { color: '#888', label: segmentName, desc: '' };
}

function segColor(segmentName) {
  return getSegmentDef(segmentName).color;
}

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
  chartZone.innerHTML = '';
  resultsZone.innerHTML = '';
  errorZone.innerHTML = '';
  lastResults = [];
});

predictBtn.addEventListener('click', runSegmentation);

async function runSegmentation() {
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
    const res = await fetch(`${API_BASE}/predict-segment`, {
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
  } else if (requestFailed) {
    showError((data && data.detail) || 'Something went wrong while processing your file.');
  } else if (data) {
    lastResults = data.results;
    renderSummary(data);
    renderScatter(data.results);
    renderTable(data.results);
    resetBtn.style.display = 'inline-flex';
    toast(`Segmented ${data.total.toLocaleString()} customers into 4 groups`, 'ok');
  }

  predictBtn.disabled = false;
  document.getElementById('predictBtnText').textContent = 'Run segmentation';
}

function showError(msg) {
  errorZone.innerHTML = `
    <div class="error-banner">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      ${msg}
    </div>`;
}

function renderSummary(data) {
  const cards = Object.entries(data.segment_summary).map(([name, info]) => `
    <div class="stat-card">
      <div class="label">
        <span style="width:8px;height:8px;border-radius:50%;background:${segColor(name)};display:inline-block;"></span>
        ${name}
      </div>
      <div class="value mono">${info.count.toLocaleString()}</div>
      <div class="delta" style="color:var(--text-dim);">${info.percentage}% &middot; avg ${info.avg_tenure}mo tenure</div>
    </div>
  `).join('');

  summaryZone.innerHTML = `
    <div class="card-grid grid-2" style="margin-bottom: 24px; grid-template-columns: repeat(4, 1fr);">
      ${cards}
    </div>`;
}

function renderScatter(results) {
  const w = 900, h = 380, pad = 30;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  const xs = results.map(r => r.pca1);
  const ys = results.map(r => r.pca2);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);

  const xFor = v => pad + ((v - xMin) / (xMax - xMin || 1)) * innerW;
  const yFor = v => pad + innerH - ((v - yMin) / (yMax - yMin || 1)) * innerH;

  const sample = results.length > 1500
    ? results.filter((_, i) => i % Math.ceil(results.length / 1500) === 0)
    : results;

  const points = sample.map(r => `
    <circle cx="${xFor(r.pca1)}" cy="${yFor(r.pca2)}" r="3" fill="${segColor(r.segment)}" opacity="0.65"/>
  `).join('');

  const legend = SEGMENT_DEFS.map(s => `
    <div style="display:flex; align-items:center; gap:6px; font-size:12.5px; color:var(--text-dim);">
      <span style="width:9px;height:9px;border-radius:50%;background:${s.color};display:inline-block;"></span>
      ${s.label}
    </div>
  `).join('');

  chartZone.innerHTML = `
    <div class="card fade-in" style="margin-bottom: 24px;">
      <div class="section-title">Customer segments (PCA projection)<span class="tag">${results.length.toLocaleString()} customers</span></div>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; display:block; margin-bottom: 14px;">
        ${points}
      </svg>
      <div style="display:flex; gap:20px; flex-wrap:wrap; justify-content:center;">
        ${legend}
      </div>
    </div>`;
}

function renderTable(results) {
  const rows = results.slice(0, 100).map((r, idx) => `
    <tr class="clickable" onclick="openSegmentDetail(${idx})">
      <td class="mono">#${r.customer_index}</td>
      <td>
        <span style="display:inline-flex; align-items:center; gap:6px;">
          <span style="width:8px;height:8px;border-radius:50%;background:${segColor(r.segment)};display:inline-block;"></span>
          ${r.segment}
        </span>
      </td>
      <td class="mono">${r.tenure} mo</td>
      <td class="mono">${r.monthly_charges}</td>
      <td>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-faint)" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
      </td>
    </tr>
  `).join('');

  resultsZone.innerHTML = `
    <div class="section-title">
      Customer assignments
      <span class="tag">Showing ${Math.min(results.length, 100)} of ${results.length} &middot; click a row for details</span>
    </div>
    <div class="table-wrap fade-in">
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Segment</th>
            <th>Tenure</th>
            <th>Monthly charges</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ============================================================
// SEGMENT DETAIL MODAL
// ============================================================

function openSegmentDetail(idx) {
  const r = lastResults[idx];
  if (!r) return;

  const def = getSegmentDef(r.segment);
  const color = def.color;
  const description = def.desc;

  const icon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="3"/><circle cx="17" cy="6" r="2.2"/><circle cx="17" cy="17" r="2.6"/><circle cx="7" cy="17" r="2"/></svg>`;

  const html = `
    ${modalHead(icon, `Customer #${r.customer_index}`, r.segment, '')}
    <div class="modal-body">

      <div class="card-grid grid-2" style="margin-bottom: 20px;">
        <div class="stat-card" style="padding:16px;">
          <div class="label">Tenure</div>
          <div class="value mono" style="font-size:22px;">${r.tenure} months</div>
        </div>
        <div class="stat-card" style="padding:16px;">
          <div class="label">Monthly charges</div>
          <div class="value mono" style="font-size:22px;">${r.monthly_charges}</div>
        </div>
      </div>

      <div class="detail-block">
        <h5>Segment profile</h5>
        <div style="background:var(--surface-2); border:1px solid var(--border); border-left:3px solid ${color}; border-radius:10px; padding:14px 16px;">
          <div style="font-weight:600; font-size:14px; margin-bottom:6px;">${r.segment}</div>
          <div style="font-size:13px; color:var(--text-dim); line-height:1.55;">${description}</div>
        </div>
      </div>

      <div class="explainer-tag">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>
        Assigned using K-Means clustering on scaled customer features, visualized here via PCA dimensionality reduction.
      </div>

    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Close</button>
    </div>`;

  openModal(html);
}
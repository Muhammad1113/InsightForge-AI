// ============================================================
// UI HELPERS — Modal + Toast system (shared across pages)
// ============================================================

function openModal(innerHtml, cls = '') {
  document.getElementById('modalHost').innerHTML = `<div class="modal ${cls}">${innerHtml}</div>`;
  document.getElementById('overlay').classList.add('show');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('overlay').classList.remove('show');
  document.getElementById('modalHost').innerHTML = '';
  document.body.style.overflow = '';
}

// Close modal when clicking the dark backdrop (not the modal itself)
document.addEventListener('click', (e) => {
  if (e.target.id === 'overlay') closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

function modalHead(iconSvg, title, subtitle, iconClass = '') {
  return `
    <div class="modal-head">
      <div class="mh-ico ${iconClass}">${iconSvg}</div>
      <div class="mh-txt">
        <h3>${title}</h3>
        <p>${subtitle}</p>
      </div>
      <button class="modal-close" onclick="closeModal()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>`;
}

function detailBlock(title, pairs) {
  const cells = pairs.map(([k, v]) => `
    <div class="dcell">
      <div class="k">${k}</div>
      <div class="v mono">${v}</div>
    </div>`).join('');

  return `
    <div class="detail-block">
      <h5>${title}</h5>
      <div class="detail-grid">${cells}</div>
    </div>`;
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================

const TOAST_ICONS = {
  ok:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6L9 17l-5-5"/></svg>`,
  danger: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
  info:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>`
};

function toast(msg, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = `<div class="ti">${TOAST_ICONS[kind] || TOAST_ICONS.info}</div><span>${msg}</span>`;
  document.getElementById('toastHost').appendChild(el);

  setTimeout(() => {
    el.style.transition = '.3s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(40px)';
    setTimeout(() => el.remove(), 300);
  }, 3200);
}
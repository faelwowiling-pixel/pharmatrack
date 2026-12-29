// Shared Utility Functions for PharmaTrack

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatRp(amount) {
  const num = Number(amount || 0);
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parts[2];
  return `${day} ${MONTHS_ID[monthIdx] || parts[1]} ${year}`;
}

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

async function apiFetch(url, options = {}) {
  const config = {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  };
  const res = await fetch(url, config);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.detail || data.message || `Error ${res.status}`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return data;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  const styles = {
    success: 'bg-slate-900 text-white border border-emerald-500/40',
    error: 'bg-rose-600 text-white border border-rose-400/50',
    info: 'bg-slate-800 text-white border border-slate-600/50',
  };
  const icons = {
    success: '<i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-400 shrink-0"></i>',
    error: '<i data-lucide="alert-circle" class="w-4 h-4 text-rose-100 shrink-0"></i>',
    info: '<i data-lucide="info" class="w-4 h-4 text-sky-300 shrink-0"></i>',
  };
  el.className = `toast-item ${styles[type] || styles.info} px-4 py-3 rounded-2xl shadow-xl text-xs font-medium flex items-center gap-2.5 transition-all duration-200 backdrop-blur-md`;
  el.innerHTML = `
    ${icons[type] || icons.info}
    <span class="flex-1 leading-snug">${escapeHtml(message)}</span>
    <button type="button" onclick="this.parentElement.remove()" class="p-0.5 rounded-lg opacity-70 hover:opacity-100 transition-opacity" aria-label="Tutup">
      <i data-lucide="x" class="w-3.5 h-3.5"></i>
    </button>
  `;
  container.appendChild(el);
  if (window.lucide) lucide.createIcons();
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(12px)';
    setTimeout(() => el.remove(), 220);
  }, 3600);
}

function renderPageSkeleton(type = 'default') {
  if (type === 'pos') {
    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
        <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div class="flex justify-between gap-4">
            <div class="h-5 w-36 bg-slate-200 rounded-lg"></div>
            <div class="h-9 w-56 bg-slate-100 rounded-xl"></div>
          </div>
          <div class="flex gap-2">
            <div class="h-7 w-16 bg-slate-200 rounded-full"></div>
            <div class="h-7 w-20 bg-slate-100 rounded-full"></div>
            <div class="h-7 w-20 bg-slate-100 rounded-full"></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${Array(6).fill('<div class="h-24 bg-slate-100 rounded-xl border border-slate-200/50"></div>').join('')}
          </div>
        </div>
        <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div class="h-6 w-32 bg-slate-200 rounded-lg"></div>
          <div class="h-10 bg-slate-100 rounded-xl"></div>
          <div class="h-28 bg-slate-100 rounded-xl"></div>
          <div class="h-12 bg-slate-200 rounded-xl"></div>
        </div>
      </div>
    `;
  }
  return `
    <div class="space-y-6 animate-pulse">
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        ${Array(4).fill('<div class="h-28 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"><div class="h-3 w-24 bg-slate-200 rounded"></div><div class="h-7 w-32 bg-slate-200 rounded-lg"></div><div class="h-3 w-20 bg-slate-100 rounded"></div></div>').join('')}
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
        <div class="h-5 w-48 bg-slate-200 rounded-lg"></div>
        <div class="h-10 bg-slate-100 rounded-xl"></div>
        <div class="h-10 bg-slate-50 rounded-xl"></div>
        <div class="h-10 bg-slate-100 rounded-xl"></div>
        <div class="h-10 bg-slate-50 rounded-xl"></div>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openModal(title, bodyHtml, maxWidthClass = 'max-w-2xl') {
  const root = document.getElementById('modal-root');
  const card = document.getElementById('modal-card');
  card.className = `bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden`;
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  root.classList.remove('hidden');
  root.classList.add('flex');
  if (window.lucide) lucide.createIcons();
}

function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.classList.remove('flex');
  document.body.classList.remove('printing-modal');
}

function printModalContent() {
  document.body.classList.add('printing-modal');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-modal'), 500);
}

function medicineStatusBadge(status) {
  if (status === 'Aman') {
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Aman</span>';
  }
  if (status === 'Menipis') {
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Menipis</span>';
  }
  return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>${escapeHtml(status)}</span>`;
}

function saleStatusBadge(status) {
  const map = {
    LUNAS: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', dot: 'bg-emerald-500', label: 'Lunas' },
    CICIL: { cls: 'bg-amber-50 text-amber-700 border-amber-200/80', dot: 'bg-amber-500', label: 'Cicil' },
    BELUM_LUNAS: { cls: 'bg-slate-100 text-slate-700 border-slate-300/80', dot: 'bg-slate-500', label: 'Belum Lunas' },
    JATUH_TEMPO: { cls: 'bg-rose-50 text-rose-700 border-rose-200/80', dot: 'bg-rose-500', label: 'Jatuh Tempo' },
  };
  const cfg = map[status] || map.BELUM_LUNAS;
  return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.cls}"><span class="w-1.5 h-1.5 rounded-full ${cfg.dot}"></span>${cfg.label}</span>`;
}

function exportToCSV(filename, headers, rows) {
  const csvLines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

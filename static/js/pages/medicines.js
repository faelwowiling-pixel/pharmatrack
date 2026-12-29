// Master & Stok Obat Page + Stock Movement Ledger
let medicinesCache = [];
let medRenderLimit = 60;

const MEDICINE_CATEGORIES = [
  'Antibiotik',
  'Analgesik & Demam',
  'Batuk, Flu & Pernapasan',
  'Saluran Cerna',
  'Vitamin & Suplemen',
  'Antihipertensi & Jantung',
  'Antidiabetes',
  'Alergi & Kortikosteroid',
  'Obat Luar, Mata & Kulit',
  'Alkes & Bahan Habis Pakai',
  'Injeksi & Infus',
  'Lainnya',
];

const MEDICINE_UNITS = [
  'Box', 'Botol', 'Tube', 'Pcs', 'Pot', 'Pack', 'Dos', 'Strip',
  'Ampul', 'Galon', 'Kaleng', 'Roll', 'Pasang', 'Tablet', 'Kapsul', 'Vial', 'Sachet',
];

async function renderMedicines() {
  const container = document.getElementById('page-content');
  container.innerHTML = `
    <div class="space-y-5">
      <!-- Header & Action Bar -->
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div class="relative flex-1 min-w-[220px] max-w-sm">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input id="med-search" type="text" placeholder="Cari SKU, nama obat, atau no. batch..." class="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" oninput="loadMedicinesTable()" />
          </div>
          <select id="med-filter-cat" class="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500" onchange="loadMedicinesTable()">
            <option value="ALL">Semua Kategori</option>
            ${MEDICINE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
          <select id="med-filter-status" class="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500" onchange="loadMedicinesTable()">
            <option value="ALL">Semua Status</option>
            <option value="Aman">Aman</option>
            <option value="Menipis">Menipis</option>
            <option value="Habis">Habis</option>
            <option value="Expired">Expired</option>
          </select>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="openStockLedgerModal()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold">
            <i data-lucide="history" class="w-4 h-4 text-teal-600"></i>
            <span>Riwayat Stok</span>
          </button>
          <button onclick="openMedicineFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Tambah Obat</span>
          </button>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th class="px-4 py-3">SKU / Batch</th>
                <th class="px-4 py-3">Nama Obat &amp; Kategori</th>
                <th class="px-4 py-3 text-right">HPP</th>
                <th class="px-4 py-3 text-right">Harga Umum (+30%)</th>
                <th class="px-4 py-3 text-right">Harga Dokter (+25%)</th>
                <th class="px-4 py-3 text-center">Stok</th>
                <th class="px-4 py-3">Kadaluarsa</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="medicines-tbody" class="divide-y divide-slate-100">
              <tr><td colspan="9" class="px-4 py-8 text-center text-slate-400 text-xs">Memuat data obat...</td></tr>
            </tbody>
          </table>
        </div>
        <div id="medicines-pagination" class="hidden px-4 py-3 border-t border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"></div>
      </div>
    </div>
  `;
  if (window.lucide) lucide.createIcons();
  await loadMedicinesTable();
}

async function loadMedicinesTable() {
  const q = document.getElementById('med-search')?.value || '';
  const cat = document.getElementById('med-filter-cat')?.value || 'ALL';
  const status = document.getElementById('med-filter-status')?.value || 'ALL';
  const tbody = document.getElementById('medicines-tbody');
  if (!tbody) return;

  try {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (cat !== 'ALL') params.set('category', cat);
    if (status !== 'ALL') params.set('status', status);

    medicinesCache = await apiFetch(`/api/medicines?${params.toString()}`);
    medRenderLimit = 60;
    renderMedicinesRows();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-6 text-center text-rose-600 text-sm">${escapeHtml(err.message)}</td></tr>`;
  }
}

function showMoreMedicines(all = false) {
  medRenderLimit = all ? medicinesCache.length : medRenderLimit + 60;
  renderMedicinesRows();
}

function renderMedicinesRows() {
  const tbody = document.getElementById('medicines-tbody');
  const pager = document.getElementById('medicines-pagination');
  if (!tbody) return;

  if (medicinesCache.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-10 text-center text-slate-400 text-sm">Tidak ada data obat yang sesuai filter.</td></tr>`;
    if (pager) pager.classList.add('hidden');
    return;
  }

  const shown = medicinesCache.slice(0, medRenderLimit);
  tbody.innerHTML = shown
    .map(
      (m) => `
    <tr class="hover:bg-slate-50/70">
      <td class="px-4 py-3">
        <div class="font-mono text-xs font-semibold text-slate-800">${escapeHtml(m.sku)}</div>
        <div class="text-[11px] text-slate-500">Batch: ${escapeHtml(m.batch_number)}</div>
      </td>
      <td class="px-4 py-3">
        <div class="font-semibold text-slate-900">${escapeHtml(m.name)}</div>
        <div class="text-xs text-slate-500">${escapeHtml(m.category)} &bull; ${escapeHtml(m.unit)}</div>
      </td>
      <td class="px-4 py-3 text-right text-slate-600">${formatRp(m.cost_price)}</td>
      <td class="px-4 py-3 text-right font-medium text-slate-900">${formatRp(m.retail_price)}</td>
      <td class="px-4 py-3 text-right font-medium text-teal-700">${formatRp(m.wholesale_price)}</td>
      <td class="px-4 py-3 text-center">
        <span class="font-bold ${m.stock <= m.min_stock ? 'text-rose-600' : 'text-slate-900'}">${m.stock}</span>
        <span class="text-xs text-slate-400">/ min ${m.min_stock}</span>
      </td>
      <td class="px-4 py-3 text-xs ${m.is_expired ? 'text-rose-600 font-bold' : m.is_expiring_soon ? 'text-amber-700 font-semibold' : 'text-slate-600'}">
        ${formatDateID(m.expiry_date)}
        ${m.is_expiring_soon && !m.is_expired ? `<div class="text-[10px]">(&lt; 90 hari)</div>` : ''}
      </td>
      <td class="px-4 py-3">${medicineStatusBadge(m.status)}</td>
      <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
        <button onclick="openMedicineFormModal(${m.id})" class="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50" title="Edit Obat">
          <i data-lucide="pencil" class="w-4 h-4"></i>
        </button>
        <button onclick="deleteMedicineItem(${m.id}, '${escapeHtml(m.name).replace(/'/g, "\\'")}')" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50" title="Hapus Obat">
          <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
      </td>
    </tr>
  `
    )
    .join('');

  if (pager) {
    pager.classList.remove('hidden');
    const remaining = medicinesCache.length - shown.length;
    pager.innerHTML = `
      <span class="text-slate-600">Menampilkan <b class="text-slate-900">${shown.length}</b> dari <b class="text-slate-900">${medicinesCache.length}</b> obat</span>
      ${
        remaining > 0
          ? `<div class="flex items-center gap-2">
              <button type="button" onclick="showMoreMedicines(false)" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700">Tampilkan 60 Lagi</button>
              <button type="button" onclick="showMoreMedicines(true)" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold">Tampilkan Semua (${remaining} sisa)</button>
            </div>`
          : `<span class="text-emerald-700 font-semibold">Semua data ditampilkan</span>`
      }
    `;
  }
  if (window.lucide) lucide.createIcons();
}

function openMedicineFormModal(medId = null) {
  const med = medId ? medicinesCache.find((x) => x.id === medId) : null;
  const isEdit = Boolean(med);

  const html = `
    <form id="medicine-form" onsubmit="submitMedicineForm(event, ${med ? med.id : 'null'})" class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Kode / SKU *</label>
          <input name="sku" required value="${med ? escapeHtml(med.sku) : ''}" placeholder="OBT-XXX-001" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">No. Batch *</label>
          <input name="batch_number" required value="${med ? escapeHtml(med.batch_number) : ''}" placeholder="BATCH-2601" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Obat *</label>
        <input name="name" required value="${med ? escapeHtml(med.name) : ''}" placeholder="Contoh: Amoxicillin 500mg (Box 100)" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
          <select name="category" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
            ${MEDICINE_CATEGORIES.map((c) => `<option value="${c}" ${med && med.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Satuan *</label>
          <select name="unit" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
            ${MEDICINE_UNITS.map((u) => `<option value="${u}" ${med && med.unit === u ? 'selected' : ''}>${u}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-teal-50/70 border border-teal-200/70 text-[11px]">
          <span class="text-teal-900 font-medium">Otomatis: <b>Umum = HPP + 30%</b> &bull; <b>Dokter = HPP + 25%</b></span>
          <button type="button" onclick="autoCalcMedicinePrices()" class="px-2.5 py-1 rounded-lg bg-white border border-teal-300 text-teal-700 hover:bg-teal-50 font-semibold transition-colors">Hitung Ulang (+30% / +25%)</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Harga Beli (HPP) *</label>
            <input id="med-cost-price" name="cost_price" type="number" min="0" step="100" required oninput="autoCalcMedicinePrices()" value="${med ? med.cost_price : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Harga Jual Umum (+30%) *</label>
            <input id="med-retail-price" name="retail_price" type="number" min="0" step="100" required value="${med ? med.retail_price : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Harga Dokter/Grosir (+25%) *</label>
            <input id="med-wholesale-price" name="wholesale_price" type="number" min="0" step="100" required value="${med ? med.wholesale_price : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Stok Saat Ini *</label>
          <input name="stock" type="number" min="0" required value="${med ? med.stock : 0}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Stok Minimum *</label>
          <input name="min_stock" type="number" min="0" required value="${med ? med.min_stock : 10}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Kadaluarsa *</label>
          <input name="expiry_date" type="date" required value="${med ? med.expiry_date : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>
      </div>

      ${
        isEdit
          ? `<div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan Penyesuaian Stok (Opsional)</label>
              <input name="adjustment_notes" placeholder="Alasan jika mengubah jumlah stok secara manual" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>`
          : ''
      }

      <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">
          ${isEdit ? 'Simpan Perubahan' : 'Simpan Obat'}
        </button>
      </div>
    </form>
  `;
  openModal(isEdit ? 'Edit Data Obat' : 'Tambah Obat Baru', html, 'max-w-2xl');
}

function autoCalcMedicinePrices() {
  const costInput = document.getElementById('med-cost-price');
  const retailInput = document.getElementById('med-retail-price');
  const wholesaleInput = document.getElementById('med-wholesale-price');
  if (!costInput || !retailInput || !wholesaleInput) return;
  const raw = String(costInput.value).trim();
  if (raw === '') return;
  const cost = Number(raw);
  if (isNaN(cost) || cost < 0) return;
  retailInput.value = Math.round(cost * 1.30);
  wholesaleInput.value = Math.round(cost * 1.25);
}

async function submitMedicineForm(e, medId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    sku: fd.get('sku').trim(),
    batch_number: fd.get('batch_number').trim(),
    name: fd.get('name').trim(),
    category: fd.get('category'),
    unit: fd.get('unit'),
    cost_price: Number(fd.get('cost_price')),
    retail_price: Number(fd.get('retail_price')),
    wholesale_price: Number(fd.get('wholesale_price')),
    stock: parseInt(fd.get('stock'), 10),
    min_stock: parseInt(fd.get('min_stock'), 10),
    expiry_date: fd.get('expiry_date'),
  };
  if (medId && fd.get('adjustment_notes')) {
    payload.adjustment_notes = fd.get('adjustment_notes').trim();
  }

  try {
    if (medId) {
      await apiFetch(`/api/medicines/${medId}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Data obat berhasil diperbarui.');
    } else {
      await apiFetch('/api/medicines', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Obat baru berhasil ditambahkan.');
    }
    closeModal();
    loadMedicinesTable();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteMedicineItem(id, name) {
  if (!confirm(`Hapus obat "${name}"?`)) return;
  try {
    await apiFetch(`/api/medicines/${id}`, { method: 'DELETE' });
    showToast('Obat berhasil dihapus.');
    loadMedicinesTable();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openStockLedgerModal() {
  openModal('Log Riwayat Keluar-Masuk Stok (Audit)', '<div class="py-8 text-center text-sm text-slate-400">Memuat riwayat stok...</div>', 'max-w-4xl');
  try {
    const rows = await apiFetch('/api/stock-movements?limit=150');
    const html = `
      <div class="overflow-x-auto max-h-[65vh]">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase sticky top-0 border-b border-slate-200">
            <tr>
              <th class="px-3 py-2.5">Waktu</th>
              <th class="px-3 py-2.5">Obat</th>
              <th class="px-3 py-2.5">Tipe</th>
              <th class="px-3 py-2.5 text-right">Qty</th>
              <th class="px-3 py-2.5 text-right">Awal &rarr; Akhir</th>
              <th class="px-3 py-2.5">Referensi</th>
              <th class="px-3 py-2.5">Keterangan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${
              rows.length === 0
                ? '<tr><td colspan="7" class="px-3 py-6 text-center text-slate-400">Belum ada riwayat pergerakan stok.</td></tr>'
                : rows
                    .map((r) => {
                      const badge =
                        r.movement_type === 'IN'
                          ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">MASUK</span>'
                          : r.movement_type === 'OUT'
                          ? '<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">KELUAR</span>'
                          : '<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">KOREKSI</span>';
                      return `
                      <tr class="hover:bg-slate-50">
                        <td class="px-3 py-2 whitespace-nowrap text-slate-500">${formatDateID(r.created_at)}</td>
                        <td class="px-3 py-2 font-medium text-slate-800">${escapeHtml(r.medicine_name)}</td>
                        <td class="px-3 py-2">${badge}</td>
                        <td class="px-3 py-2 text-right font-bold">${r.quantity} ${escapeHtml(r.unit)}</td>
                        <td class="px-3 py-2 text-right text-slate-600">${r.stock_before} &rarr; <b>${r.stock_after}</b></td>
                        <td class="px-3 py-2 font-mono text-[11px] text-slate-600">${escapeHtml(r.reference_code || '-')}</td>
                        <td class="px-3 py-2 text-slate-600">${escapeHtml(r.notes || '-')}</td>
                      </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    `;
    document.getElementById('modal-body').innerHTML = html;
  } catch (err) {
    document.getElementById('modal-body').innerHTML = `<div class="text-rose-600 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

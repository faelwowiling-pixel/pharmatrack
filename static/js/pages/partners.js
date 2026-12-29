// Data Dokter / Apotek & Piutang Page
let partnersCache = [];
let partnerSalesCache = [];
let partnersRenderLimit = 50;

async function renderPartners() {
  const container = document.getElementById('page-content');
  container.innerHTML = renderPageSkeleton('default');

  try {
    const [partners, sales] = await Promise.all([
      apiFetch('/api/partners'),
      apiFetch('/api/sales?customer_type=MITRA'),
    ]);
    partnersCache = partners;
    partnerSalesCache = sales;
    partnersRenderLimit = 50;

    const totalDoctors = partners.filter((p) => p.partner_type === 'DOKTER').length;
    const totalPharmacies = partners.filter((p) => p.partner_type === 'APOTEK').length;
    const totalCustomRules = partners.reduce((acc, p) => acc + (p.custom_price_count || 0), 0);
    const totalReceivables = partners.reduce((acc, p) => acc + (p.total_receivable || 0), 0);
    const totalOverdue = partners.reduce((acc, p) => acc + (p.overdue_count || 0), 0);

    container.innerHTML = `
      <div class="space-y-6">
        <!-- 4-Card Summary Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div class="kpi-card rounded-2xl p-5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Mitra B2B</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shadow-teal-500/20"><i data-lucide="building-2" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">${partners.length} Mitra</div>
            <div class="mt-1 text-xs text-slate-500">${totalDoctors} Dokter &bull; ${totalPharmacies} Apotek</div>
          </div>

          <div class="kpi-card rounded-2xl p-5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Aturan Harga Khusus</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/20"><i data-lucide="tags" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold text-violet-700 tabular-nums">${totalCustomRules} Item</div>
            <div class="mt-1 text-xs text-slate-500">Harga custom aktif lintas mitra</div>
          </div>

          <div class="kpi-card rounded-2xl p-5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Piutang Aktif</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-sm shadow-sky-500/20"><i data-lucide="wallet" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-xl font-extrabold text-sky-700 tabular-nums">${formatRp(totalReceivables)}</div>
            <div class="mt-1 text-xs text-slate-500">Sisa tagihan belum lunas</div>
          </div>

          <div class="kpi-card rounded-2xl p-5 ${totalOverdue > 0 ? 'border-rose-200/90' : ''}">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Faktur Jatuh Tempo</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br ${totalOverdue > 0 ? 'from-rose-500 to-pink-600 shadow-rose-500/25' : 'from-emerald-500 to-teal-600 shadow-emerald-500/20'} text-white flex items-center justify-center shadow-sm"><i data-lucide="${totalOverdue > 0 ? 'alert-octagon' : 'check-circle-2'}" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold tabular-nums ${totalOverdue > 0 ? 'text-rose-600' : 'text-emerald-600'}">${totalOverdue} Faktur</div>
            <div class="mt-1 text-xs text-slate-500">${totalOverdue > 0 ? 'Perlu segera ditindaklanjuti' : 'Semua tagihan aman terkendali'}</div>
          </div>
        </div>

        <!-- Partners Master Table -->
        <div class="card-elevated rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-bold text-slate-900 text-sm tracking-tight">Database Mitra B2B (Dokter &amp; Apotek)</h2>
              <p class="text-xs text-slate-500 mt-0.5">Kelola daftar harga khusus obat, total belanja, dan sisa piutang masing-masing mitra</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="relative w-52">
                <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
                <input id="partner-list-search" type="text" placeholder="Cari mitra / PIC / telp..." oninput="partnersRenderLimit = 50; filterPartnersTable()" class="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white" />
              </div>
              <select id="partner-type-filter" onchange="partnersRenderLimit = 50; filterPartnersTable()" class="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-medium">
                <option value="ALL">Semua Tipe</option>
                <option value="DOKTER">Dokter / Klinik</option>
                <option value="APOTEK">Apotek</option>
              </select>
              <button onclick="openPartnerFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-semibold shadow-sm shadow-teal-600/20">
                <i data-lucide="plus" class="w-4 h-4"></i>
                <span>Tambah Mitra</span>
              </button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50/90 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/70">
                <tr>
                  <th class="px-4 py-3">Tipe</th>
                  <th class="px-4 py-3">Nama Dokter / Apotek</th>
                  <th class="px-4 py-3">PIC &amp; Kontak</th>
                  <th class="px-4 py-3 text-center">Faktur</th>
                  <th class="px-4 py-3 text-right">Total Belanja</th>
                  <th class="px-4 py-3 text-right">Sisa Piutang</th>
                  <th class="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody id="partners-list-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
          <div id="partners-pagination" class="hidden px-4 py-3 border-t border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"></div>
        </div>

        <!-- Invoices & Receivables Table -->
        <div class="card-elevated rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-bold text-slate-900 text-sm tracking-tight">Daftar Faktur B2B &amp; Pembayaran Cicilan</h2>
              <p class="text-xs text-slate-500 mt-0.5">Catat pembayaran cicilan / pelunasan dan pantau riwayat pembayaran per faktur</p>
            </div>
            <select id="partner-inv-filter" onchange="filterPartnerInvoices()" class="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-medium">
              <option value="ALL">Semua Status</option>
              <option value="UNPAID">Belum Lunas / Cicil / Jatuh Tempo</option>
              <option value="LUNAS">Lunas</option>
            </select>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50/90 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/70">
                <tr>
                  <th class="px-4 py-3">Faktur</th>
                  <th class="px-4 py-3">Mitra</th>
                  <th class="px-4 py-3">Skema</th>
                  <th class="px-4 py-3">Jatuh Tempo</th>
                  <th class="px-4 py-3 text-right">Total</th>
                  <th class="px-4 py-3 text-right">Terbayar</th>
                  <th class="px-4 py-3 text-right">Sisa</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody id="partner-invoices-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    filterPartnersTable();
    filterPartnerInvoices();
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    container.innerHTML = `<div class="p-6 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function showMorePartners(all = false) {
  partnersRenderLimit = all ? partnersCache.length : partnersRenderLimit + 50;
  filterPartnersTable();
}

function filterPartnersTable() {
  const tbody = document.getElementById('partners-list-tbody');
  const pager = document.getElementById('partners-pagination');
  if (!tbody) return;
  const q = (document.getElementById('partner-list-search')?.value || '').toLowerCase().trim();
  const typeFilter = document.getElementById('partner-type-filter')?.value || 'ALL';

  const rows = partnersCache.filter((p) => {
    const matchType = typeFilter === 'ALL' || p.partner_type === typeFilter;
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.pic_name.toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.address || '').toLowerCase().includes(q);
    return matchType && matchQ;
  });

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-10 text-center text-slate-400 text-xs">Tidak ada mitra yang cocok dengan pencarian.</td></tr>`;
    if (pager) pager.classList.add('hidden');
    return;
  }

  const shown = rows.slice(0, partnersRenderLimit);
  tbody.innerHTML = shown
    .map(
      (p) => `
    <tr class="hover:bg-slate-50/80 transition-colors">
      <td class="px-4 py-3">
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${p.partner_type === 'DOKTER' ? 'bg-teal-50 text-teal-700 border-teal-200/80' : 'bg-sky-50 text-sky-700 border-sky-200/80'}">${p.partner_type}</span>
      </td>
      <td class="px-4 py-3">
        <div class="font-bold text-slate-900 text-xs">${escapeHtml(p.name)}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(p.address)}</div>
      </td>
      <td class="px-4 py-3 text-xs">
        <div class="font-semibold text-slate-800">${escapeHtml(p.pic_name)}</div>
        <div class="text-[11px] text-slate-500">${escapeHtml(p.phone)}</div>
      </td>
      <td class="px-4 py-3 text-center text-xs font-bold tabular-nums">${p.total_orders}</td>
      <td class="px-4 py-3 text-right text-xs font-semibold text-slate-700 tabular-nums">${formatRp(p.total_spent)}</td>
      <td class="px-4 py-3 text-right text-xs font-bold tabular-nums ${p.total_receivable > 0 ? 'text-rose-600' : 'text-emerald-600'}">
        ${formatRp(p.total_receivable)}
        ${p.overdue_count > 0 ? `<div class="text-[10px] text-rose-600 font-bold">${p.overdue_count} Jatuh Tempo!</div>` : ''}
      </td>
      <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
        <button onclick="openPartnerPriceListModal(${p.id})" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50/80 text-teal-700 hover:bg-teal-100 text-xs font-semibold transition-colors" title="Kelola Daftar Harga Obat">
          <i data-lucide="tags" class="w-3.5 h-3.5"></i>
          <span>Kelola Harga${p.custom_price_count > 0 ? ` (${p.custom_price_count})` : ''}</span>
        </button>
        <button onclick="openPartnerFormModal(${p.id})" class="p-1.5 rounded-xl text-slate-500 hover:text-teal-600 hover:bg-teal-50 transition-colors" title="Edit Mitra">
          <i data-lucide="pencil" class="w-4 h-4"></i>
        </button>
      </td>
    </tr>`
    )
    .join('');

  if (pager) {
    pager.classList.remove('hidden');
    const remaining = rows.length - shown.length;
    pager.innerHTML = `
      <span class="text-slate-600">Menampilkan <b class="text-slate-900">${shown.length}</b> dari <b class="text-slate-900">${rows.length}</b> mitra</span>
      ${
        remaining > 0
          ? `<div class="flex items-center gap-2">
              <button type="button" onclick="showMorePartners(false)" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700">Tampilkan 50 Lagi</button>
              <button type="button" onclick="showMorePartners(true)" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold">Tampilkan Semua (${remaining} sisa)</button>
            </div>`
          : `<span class="text-emerald-700 font-semibold">Semua data ditampilkan</span>`
      }
    `;
  }

  if (window.lucide) lucide.createIcons();
}

function filterPartnerInvoices() {
  const filter = document.getElementById('partner-inv-filter')?.value || 'ALL';
  const tbody = document.getElementById('partner-invoices-tbody');
  if (!tbody) return;

  let rows = partnerSalesCache;
  if (filter === 'UNPAID') {
    rows = rows.filter((s) => s.status !== 'LUNAS');
  } else if (filter === 'LUNAS') {
    rows = rows.filter((s) => s.status === 'LUNAS');
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-10 text-center text-slate-400 text-xs">Tidak ada faktur untuk filter ini.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map(
      (s) => `
    <tr class="hover:bg-slate-50/80 transition-colors">
      <td class="px-4 py-3">
        <div class="font-mono text-xs font-semibold text-slate-900">${escapeHtml(s.invoice_number)}</div>
        <div class="text-[11px] text-slate-500">${formatDateID(s.sale_date)}</div>
      </td>
      <td class="px-4 py-3 text-xs font-semibold text-slate-800">${escapeHtml(s.partner_name)}</td>
      <td class="px-4 py-3 text-xs text-slate-600 font-medium">${escapeHtml(s.payment_scheme)}</td>
      <td class="px-4 py-3 text-xs ${s.status === 'JATUH_TEMPO' ? 'text-rose-600 font-bold' : 'text-slate-600'}">${formatDateID(s.due_date)}</td>
      <td class="px-4 py-3 text-right text-xs font-medium tabular-nums">${formatRp(s.total_amount)}</td>
      <td class="px-4 py-3 text-right text-xs text-emerald-700 font-semibold tabular-nums">${formatRp(s.paid_amount)}</td>
      <td class="px-4 py-3 text-right text-xs font-bold tabular-nums ${s.remaining_amount > 0 ? 'text-rose-600' : 'text-slate-400'}">${formatRp(s.remaining_amount)}</td>
      <td class="px-4 py-3">${saleStatusBadge(s.status)}</td>
      <td class="px-4 py-3 text-right whitespace-nowrap space-x-1">
        <button onclick="openInstallmentHistoryModal(${s.id})" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition-colors">Riwayat</button>
        ${
          s.remaining_amount > 0
            ? `<button onclick="openQuickPaymentModal(${s.id}, () => renderPartners())" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition-colors">Catat Bayar</button>`
            : ''
        }
      </td>
    </tr>
  `
    )
    .join('');
}

function openPartnerFormModal(partnerId = null) {
  const p = partnerId ? partnersCache.find((x) => x.id === partnerId) : null;
  const html = `
    <form onsubmit="submitPartnerForm(event, ${p ? p.id : 'null'})" class="space-y-3.5">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tipe Mitra *</label>
          <select name="partner_type" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
            <option value="DOKTER" ${p && p.partner_type === 'DOKTER' ? 'selected' : ''}>Dokter / Klinik</option>
            <option value="APOTEK" ${p && p.partner_type === 'APOTEK' ? 'selected' : ''}>Apotek</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">No. Telepon / WA *</label>
          <input name="phone" required value="${p ? escapeHtml(p.phone) : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Dokter / Apotek *</label>
        <input name="name" required value="${p ? escapeHtml(p.name) : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nama PIC *</label>
        <input name="pic_name" required value="${p ? escapeHtml(p.pic_name) : ''}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Alamat *</label>
        <textarea name="address" required rows="2" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl">${p ? escapeHtml(p.address) : ''}</textarea>
      </div>
      <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Batal</button>
        <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">Simpan</button>
      </div>
    </form>
  `;
  openModal(p ? 'Edit Data Mitra' : 'Tambah Mitra Baru', html, 'max-w-lg');
}

async function submitPartnerForm(e, partnerId) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    if (partnerId) {
      await apiFetch(`/api/partners/${partnerId}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Data mitra diperbarui.');
    } else {
      await apiFetch('/api/partners', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Mitra baru ditambahkan.');
    }
    closeModal();
    renderPartners();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

let paymentSuccessCallback = null;

async function openQuickPaymentModal(saleId, onSuccess = null) {
  paymentSuccessCallback = onSuccess;
  openModal('Catat Pembayaran Cicilan / Pelunasan', '<div class="py-6 text-center text-sm text-slate-400">Memuat detail faktur...</div>', 'max-w-lg');
  try {
    const s = await apiFetch(`/api/sales/${saleId}`);
    const html = `
      <form onsubmit="submitInstallmentPayment(event, ${s.id})" class="space-y-4">
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 tabular-nums">
          <div class="flex justify-between"><span class="text-slate-500">Faktur:</span><span class="font-mono font-bold text-slate-900">${escapeHtml(s.invoice_number)}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">Mitra:</span><span class="font-semibold text-slate-900">${escapeHtml(s.partner_name)}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">Total Tagihan:</span><span>${formatRp(s.total_amount)}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">Sudah Dibayar:</span><span class="text-emerald-700 font-semibold">${formatRp(s.paid_amount)}</span></div>
          <div class="flex justify-between pt-2 border-t border-slate-200"><span class="font-bold text-slate-700">Sisa Tagihan:</span><span class="font-extrabold text-rose-600 text-sm">${formatRp(s.remaining_amount)}</span></div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Bayar *</label>
            <input name="payment_date" type="date" required value="${todayISO()}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Metode Pembayaran *</label>
            <select name="payment_method" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
              <option value="Transfer">Transfer</option>
              <option value="Cash">Cash</option>
              <option value="QRIS">QRIS</option>
            </select>
          </div>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="text-xs font-semibold text-slate-700">Nominal Bayar (Rp) *</label>
            <button type="button" onclick="document.getElementById('pay-amount-input').value = ${s.remaining_amount}" class="text-[11px] font-semibold text-teal-600 hover:underline">Lunasi Penuh</button>
          </div>
          <input id="pay-amount-input" name="amount" type="number" min="1" max="${s.remaining_amount}" step="100" required value="${s.remaining_amount}" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-bold" />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan (Opsional)</label>
          <input name="notes" placeholder="Contoh: Cicilan ke-2 via BCA" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">Simpan Pembayaran</button>
        </div>
      </form>
    `;
    document.getElementById('modal-body').innerHTML = html;
  } catch (err) {
    document.getElementById('modal-body').innerHTML = `<div class="text-rose-600 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

async function submitInstallmentPayment(e, saleId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    payment_date: fd.get('payment_date'),
    amount: Number(fd.get('amount')),
    payment_method: fd.get('payment_method'),
    notes: fd.get('notes').trim() || null,
  };
  try {
    const updated = await apiFetch(`/api/sales/${saleId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    closeModal();
    showToast(`Pembayaran berhasil dicatat! Status faktur: ${updated.status}`);
    if (typeof paymentSuccessCallback === 'function') {
      paymentSuccessCallback();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openInstallmentHistoryModal(saleId) {
  openModal('Riwayat Pembayaran Cicilan Faktur', '<div class="py-6 text-center text-sm text-slate-400">Memuat riwayat...</div>', 'max-w-xl');
  try {
    const s = await apiFetch(`/api/sales/${saleId}`);
    const html = `
      <div class="space-y-4">
        <div class="flex items-center justify-between bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <div class="font-mono font-bold text-slate-900">${escapeHtml(s.invoice_number)}</div>
            <div class="text-slate-600 mt-0.5">${escapeHtml(s.partner_name)}</div>
          </div>
          <div class="text-right">
            ${saleStatusBadge(s.status)}
            <div class="mt-1 text-slate-500 tabular-nums">Sisa: <b class="text-rose-600">${formatRp(s.remaining_amount)}</b></div>
          </div>
        </div>

        <table class="w-full text-xs text-left border-collapse">
          <thead class="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th class="px-3 py-2">Tanggal Bayar</th>
              <th class="px-3 py-2">Metode</th>
              <th class="px-3 py-2">Catatan</th>
              <th class="px-3 py-2 text-right">Nominal</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${
              s.installments.length === 0
                ? '<tr><td colspan="4" class="px-3 py-6 text-center text-slate-400">Belum ada pembayaran tercatat.</td></tr>'
                : s.installments
                    .map(
                      (p) => `
                  <tr>
                    <td class="px-3 py-2">${formatDateID(p.payment_date)}</td>
                    <td class="px-3 py-2">${escapeHtml(p.payment_method)}</td>
                    <td class="px-3 py-2 text-slate-600">${escapeHtml(p.notes || '-')}</td>
                    <td class="px-3 py-2 text-right font-semibold text-emerald-700 tabular-nums">${formatRp(p.amount)}</td>
                  </tr>`
                    )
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

let activePriceListPartnerId = null;
let partnerPriceItems = [];
let partnerPriceDraft = {};
let partnerPriceLimit = 60;

function renderPartnerMarginBadge(item, val) {
  const hasCustom = val !== null && val !== undefined;
  const effectivePrice = hasCustom ? Number(val) : item.wholesale_price;
  const diff = effectivePrice - item.cost_price;
  const pct = item.cost_price > 0 ? Math.round((diff / item.cost_price) * 100) : 0;

  if (diff < 0) {
    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600"><i data-lucide="alert-triangle" class="w-3 h-3"></i>Rugi ${formatRp(Math.abs(diff))} (di bawah HPP!)</span>`;
  }
  return `<span class="inline-flex items-center gap-1 text-[10px] font-semibold ${hasCustom ? 'text-emerald-700' : 'text-slate-500'}">Margin: +${formatRp(diff)} (${pct >= 0 ? '+' : ''}${pct}%)</span>`;
}

async function openPartnerPriceListModal(partnerId) {
  activePriceListPartnerId = partnerId;
  partnerPriceItems = [];
  partnerPriceDraft = {};
  partnerPriceLimit = 60;
  openModal(
    'Kelola Daftar Harga Obat Mitra',
    '<div class="py-10 text-center text-sm text-slate-400">Memuat daftar harga obat...</div>',
    'max-w-5xl'
  );

  try {
    const data = await apiFetch(`/api/partners/${partnerId}/prices`);
    partnerPriceItems = data.items || [];
    partnerPriceItems.forEach((item) => {
      partnerPriceDraft[item.medicine_id] = item.custom_price;
    });

    const p = data.partner;
    const categories = [...new Set(partnerPriceItems.map((i) => i.category || 'Lainnya'))].sort();
    document.getElementById('modal-title').textContent = `Daftar Harga Khusus — ${p.name}`;

    const html = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/80">
          <div class="text-xs">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${p.partner_type === 'DOKTER' ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-sky-50 text-sky-700 border-sky-200'}">${escapeHtml(p.partner_type)}</span>
            <span class="font-bold text-slate-900 ml-1.5">${escapeHtml(p.name)}</span>
            <span class="text-slate-500 ml-1">(${escapeHtml(p.pic_name)})</span>
            <div class="text-[11px] text-slate-500 mt-1">Kosongkan kolom harga khusus jika ingin otomatis memakai <b>Harga Default Dokter/Grosir</b>.</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative w-48">
              <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input id="partner-price-search" type="text" placeholder="Cari nama / SKU..." oninput="partnerPriceLimit = 60; renderPartnerPriceRows()" class="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
            </div>
            <select id="partner-price-cat-filter" onchange="partnerPriceLimit = 60; renderPartnerPriceRows()" class="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-medium">
              <option value="ALL">Semua Jenis</option>
              ${categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
            </select>
            <select id="partner-price-filter" onchange="partnerPriceLimit = 60; renderPartnerPriceRows()" class="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-medium">
              <option value="ALL">Semua Obat</option>
              <option value="CUSTOM">Sudah Harga Khusus</option>
            </select>
            <button type="button" onclick="togglePartnerAddMedForm()" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-semibold shadow-sm whitespace-nowrap">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Tambah Obat Baru</span>
            </button>
          </div>
        </div>

        <div id="partner-add-med-panel" class="hidden p-4 rounded-2xl bg-gradient-to-br from-teal-50/80 to-emerald-50/40 border border-teal-200/90 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm"><i data-lucide="pill" class="w-4 h-4"></i></span>
              <div>
                <div class="text-xs font-bold text-teal-950">Tambah Jenis Obat Baru ke Master &amp; Harga Mitra</div>
                <div class="text-[11px] text-teal-700">Obat baru otomatis masuk ke Master Obat dan langsung diberi harga khusus untuk mitra ini.</div>
              </div>
            </div>
            <button type="button" onclick="togglePartnerAddMedForm(false)" class="p-1.5 rounded-lg text-teal-700 hover:bg-teal-100 transition-colors" title="Tutup form">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
          <form id="partner-add-med-form" onsubmit="submitPartnerNewMedicine(event, ${p.id})" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div class="sm:col-span-2">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Nama Obat *</label>
                <input name="name" required minlength="2" placeholder="Contoh: Paracetamol Drop 15ml" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">SKU (Opsional)</label>
                <input name="sku" placeholder="Otomatis jika dikosongkan" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Jenis / Kategori Obat *</label>
                <input name="category" required list="partner-med-cat-list" value="Lainnya" placeholder="Pilih atau ketik jenis..." class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
                <datalist id="partner-med-cat-list">
                  ${(typeof MEDICINE_CATEGORIES !== 'undefined' ? MEDICINE_CATEGORIES : ['Antibiotik', 'Analgesik', 'Vitamin & Suplemen', 'Antihipertensi', 'Antidiabetes', 'Saluran Cerna', 'Antihistamin', 'Obat Luar', 'Lainnya']).map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
                </datalist>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Satuan *</label>
                <input name="unit" required list="partner-med-unit-list" value="Box" placeholder="Box / Botol / Vial..." class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
                <datalist id="partner-med-unit-list">
                  ${[...new Set([...(typeof MEDICINE_UNITS !== 'undefined' ? MEDICINE_UNITS : ['Box', 'Strip', 'Botol', 'Tablet', 'Kapsul', 'Tube']), 'Vial', 'Ampul', 'Sachet', 'Pcs'])].map((u) => `<option value="${escapeHtml(u)}"></option>`).join('')}
                </datalist>
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">HPP / Harga Beli *</label>
                <input name="cost_price" type="number" min="0" step="100" required placeholder="0" oninput="autoCalcPartnerNewMedPrices(this.form)" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-teal-800 mb-1">Harga Khusus Mitra *</label>
                <input name="custom_price" type="number" min="0" step="100" required placeholder="0" class="w-full px-2.5 py-1.5 text-xs border border-teal-400 rounded-lg bg-white font-bold text-teal-900" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Default Dokter (+25%)</label>
                <input name="wholesale_price" type="number" min="0" step="100" placeholder="Otomatis +25%" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Default Umum (+30%)</label>
                <input name="retail_price" type="number" min="0" step="100" placeholder="Otomatis +30%" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Stok Awal</label>
                <input name="stock" type="number" min="0" value="10" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Kadaluarsa (Opsional)</label>
                <input name="expiry_date" type="date" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
              </div>
              <div class="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onclick="togglePartnerAddMedForm(false)" class="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50">Tutup</button>
                <button type="submit" class="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">Tambahkan Obat</button>
              </div>
            </div>
          </form>
        </div>

        <div class="overflow-x-auto max-h-[50vh] border border-slate-200/90 rounded-2xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead class="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th class="px-3.5 py-3">Nama Obat &amp; SKU</th>
                <th class="px-3.5 py-3 text-right">HPP (Beli)</th>
                <th class="px-3.5 py-3 text-right">Default Umum / Dokter</th>
                <th class="px-3.5 py-3 w-64">Harga Khusus Mitra (Rp) &amp; Estimasi Margin</th>
              </tr>
            </thead>
            <tbody id="partner-price-tbody" class="divide-y divide-slate-100"></tbody>
          </table>
        </div>

        <div class="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
          <div id="partner-price-summary" class="text-xs text-slate-600"></div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Batal</button>
            <button type="button" onclick="savePartnerPrices(${p.id})" class="px-5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-bold shadow-md shadow-teal-600/20">Simpan Daftar Harga</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-body').innerHTML = html;
    renderPartnerPriceRows();
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    document.getElementById('modal-body').innerHTML = `<div class="text-rose-600 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function renderPartnerPriceRows() {
  const tbody = document.getElementById('partner-price-tbody');
  if (!tbody) return;
  const q = (document.getElementById('partner-price-search')?.value || '').toLowerCase().trim();
  const catFilter = document.getElementById('partner-price-cat-filter')?.value || 'ALL';
  const filter = document.getElementById('partner-price-filter')?.value || 'ALL';

  const filtered = partnerPriceItems.filter((item) => {
    const matchQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q);
    const matchCat = catFilter === 'ALL' || (item.category || 'Lainnya') === catFilter;
    const hasCustom = partnerPriceDraft[item.medicine_id] !== null && partnerPriceDraft[item.medicine_id] !== undefined;
    const matchFilter = filter === 'ALL' || (filter === 'CUSTOM' && hasCustom);
    return matchQ && matchCat && matchFilter;
  });

  const customCount = Object.values(partnerPriceDraft).filter((v) => v !== null && v !== undefined).length;
  const sumEl = document.getElementById('partner-price-summary');
  if (sumEl) {
    sumEl.innerHTML = `<b class="text-teal-700">${customCount}</b> dari <b>${partnerPriceItems.length}</b> obat memiliki harga khusus.`;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="px-4 py-10 text-center text-slate-400">Tidak ada obat yang cocok dengan filter atau pencarian.</td></tr>`;
    return;
  }

  const shown = filtered.slice(0, partnerPriceLimit);
  const remaining = filtered.length - shown.length;

  const rowsHtml = shown
    .map((item) => {
      const val = partnerPriceDraft[item.medicine_id];
      const hasCustom = val !== null && val !== undefined;
      const belowCost = hasCustom && Number(val) < item.cost_price;
      return `
        <tr class="hover:bg-slate-50/80 transition-colors ${hasCustom ? 'bg-teal-50/25' : ''}">
          <td class="px-3.5 py-2.5">
            <div class="font-bold text-slate-900">${escapeHtml(item.name)}</div>
            <div class="text-[11px] text-slate-500 font-mono mt-0.5">${escapeHtml(item.sku)} &bull; ${escapeHtml(item.category || 'Lainnya')} &bull; ${escapeHtml(item.unit)}</div>
          </td>
          <td class="px-3.5 py-2.5 text-right font-semibold text-slate-600 tabular-nums">${formatRp(item.cost_price)}</td>
          <td class="px-3.5 py-2.5 text-right tabular-nums">
            <div class="text-slate-500 text-[11px]">Umum: ${formatRp(item.retail_price)}</div>
            <div class="font-bold text-slate-800">Dokter: ${formatRp(item.wholesale_price)}</div>
          </td>
          <td class="px-3.5 py-2.5">
            <div class="flex items-center gap-1.5">
              <div class="relative flex-1">
                <span class="text-[10px] font-semibold text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">Rp</span>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value="${hasCustom ? val : ''}"
                  placeholder="Default: ${Math.round(item.wholesale_price)}"
                  oninput="onPartnerPriceInputChange(${item.medicine_id}, this.value)"
                  class="w-full pl-7 pr-2.5 py-1.5 text-xs border rounded-lg tabular-nums ${
                    belowCost
                      ? 'border-rose-400 bg-rose-50 text-rose-700 font-bold'
                      : hasCustom
                      ? 'border-teal-400 bg-white font-bold text-teal-800'
                      : 'border-slate-200 bg-white'
                  }"
                />
              </div>
              ${
                hasCustom
                  ? `<button type="button" onclick="clearSinglePartnerPrice(${item.medicine_id})" title="Hapus harga khusus (kembali ke default)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"><i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i></button>`
                  : ''
              }
            </div>
            <div id="partner-margin-${item.medicine_id}" class="mt-1 tabular-nums">${renderPartnerMarginBadge(item, val)}</div>
          </td>
        </tr>
      `;
    })
    .join('');

  const moreRow =
    remaining > 0
      ? `<tr class="bg-slate-50/90">
          <td colspan="4" class="px-4 py-3 text-center">
            <span class="text-slate-500 mr-3">Menampilkan <b>${shown.length}</b> dari <b>${filtered.length}</b> obat</span>
            <button type="button" onclick="showMorePartnerPrices(false)" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700 mr-1.5">Tampilkan 60 Lagi</button>
            <button type="button" onclick="showMorePartnerPrices(true)" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold">Tampilkan Semua (${remaining} sisa)</button>
          </td>
        </tr>`
      : '';

  tbody.innerHTML = rowsHtml + moreRow;

  if (window.lucide) lucide.createIcons();
}

function showMorePartnerPrices(all = false) {
  partnerPriceLimit = all ? partnerPriceItems.length : partnerPriceLimit + 60;
  renderPartnerPriceRows();
}

function onPartnerPriceInputChange(medId, rawVal) {
  const trimmed = String(rawVal).trim();
  if (trimmed === '') {
    partnerPriceDraft[medId] = null;
  } else {
    const num = Number(trimmed);
    partnerPriceDraft[medId] = isNaN(num) || num < 0 ? null : num;
  }
  const customCount = Object.values(partnerPriceDraft).filter((v) => v !== null && v !== undefined).length;
  const sumEl = document.getElementById('partner-price-summary');
  if (sumEl) {
    sumEl.innerHTML = `<b class="text-teal-700">${customCount}</b> dari <b>${partnerPriceItems.length}</b> obat memiliki harga khusus.`;
  }
  const item = partnerPriceItems.find((x) => x.medicine_id === medId);
  const marginEl = document.getElementById(`partner-margin-${medId}`);
  if (item && marginEl) {
    marginEl.innerHTML = renderPartnerMarginBadge(item, partnerPriceDraft[medId]);
    if (window.lucide) lucide.createIcons();
  }
}

function clearSinglePartnerPrice(medId) {
  partnerPriceDraft[medId] = null;
  renderPartnerPriceRows();
}

function togglePartnerAddMedForm(forceShow = null) {
  const panel = document.getElementById('partner-add-med-panel');
  if (!panel) return;
  if (forceShow === true) {
    panel.classList.remove('hidden');
  } else if (forceShow === false) {
    panel.classList.add('hidden');
  } else {
    panel.classList.toggle('hidden');
  }
  if (!panel.classList.contains('hidden')) {
    const firstInput = panel.querySelector('input[name="name"]');
    if (firstInput) firstInput.focus();
  }
  if (window.lucide) lucide.createIcons();
}

function autoCalcPartnerNewMedPrices(form) {
  if (!form) return;
  const raw = String(form.cost_price.value || '').trim();
  if (raw === '') return;
  const cost = Number(raw);
  if (isNaN(cost) || cost < 0) return;
  const wholesale = Math.round(cost * 1.25);
  const retail = Math.round(cost * 1.30);
  form.wholesale_price.value = wholesale;
  form.retail_price.value = retail;
  form.custom_price.placeholder = `Default Dokter (+25%): ${wholesale}`;
}

async function submitPartnerNewMedicine(e, partnerId) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const optNum = (key) => {
    const raw = String(fd.get(key) ?? '').trim();
    return raw === '' ? null : Number(raw);
  };
  const optStr = (key) => {
    const raw = String(fd.get(key) ?? '').trim();
    return raw === '' ? null : raw;
  };

  const payload = {
    name: String(fd.get('name') ?? '').trim(),
    sku: optStr('sku'),
    category: String(fd.get('category') ?? 'Lainnya').trim() || 'Lainnya',
    unit: String(fd.get('unit') ?? 'Box').trim() || 'Box',
    cost_price: Number(fd.get('cost_price')),
    custom_price: Number(fd.get('custom_price')),
    wholesale_price: optNum('wholesale_price'),
    retail_price: optNum('retail_price'),
    stock: parseInt(fd.get('stock') || '0', 10) || 0,
    expiry_date: optStr('expiry_date'),
  };

  try {
    const created = await apiFetch(`/api/partners/${partnerId}/prices/new-medicine`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    partnerPriceItems.push(created);
    partnerPriceItems.sort((a, b) => a.name.localeCompare(b.name));
    partnerPriceDraft[created.medicine_id] = created.custom_price;

    // Ensure the new category appears in the category filter dropdown
    const catSel = document.getElementById('partner-price-cat-filter');
    if (catSel && created.category) {
      const exists = Array.from(catSel.options).some((opt) => opt.value === created.category);
      if (!exists) {
        const opt = document.createElement('option');
        opt.value = created.category;
        opt.textContent = created.category;
        catSel.appendChild(opt);
      }
    }

    e.target.reset();
    togglePartnerAddMedForm(false);
    renderPartnerPriceRows();
    showToast(`Obat '${created.name}' ditambahkan ke master & harga khusus mitra.`);
    renderPartners();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function savePartnerPrices(partnerId) {
  const pricesPayload = partnerPriceItems.map((item) => ({
    medicine_id: item.medicine_id,
    custom_price:
      partnerPriceDraft[item.medicine_id] !== undefined && partnerPriceDraft[item.medicine_id] !== null
        ? Number(partnerPriceDraft[item.medicine_id])
        : null,
  }));

  try {
    const res = await apiFetch(`/api/partners/${partnerId}/prices`, {
      method: 'PUT',
      body: JSON.stringify({ prices: pricesPayload }),
    });
    showToast(res.message || 'Daftar harga khusus mitra berhasil disimpan.');
    closeModal();
    renderPartners();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Kasir & Penjualan (POS Umum & B2B Dokter/Apotek)
let posMedicines = [];
let posPartners = [];
let posCart = [];
let posCustomerType = 'UMUM'; // UMUM | MITRA
let posSelectedPartnerId = null;
let posPartnerPrices = {}; // { medicine_id: custom_price }
let posCategoryFilter = 'ALL';
let posCatalogLimit = 60;

async function renderPOS() {
  const container = document.getElementById('page-content');
  container.innerHTML = renderPageSkeleton('pos');

  try {
    [posMedicines, posPartners] = await Promise.all([
      apiFetch('/api/medicines'),
      apiFetch('/api/partners'),
    ]);

    container.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Left: Medicine Catalog Picker -->
        <div class="lg:col-span-7 space-y-4">
          <div class="card-elevated rounded-2xl p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-bold text-slate-900 text-sm tracking-tight">Katalog Obat</h2>
                <p class="text-xs text-slate-500">Klik kartu obat untuk langsung menambahkan ke nota</p>
              </div>
              <div class="relative w-full sm:w-64">
                <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
                <input id="pos-med-search" type="text" placeholder="Cari nama, SKU, atau jenis..." class="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white" oninput="posCatalogLimit = 60; renderPosCatalog()" />
              </div>
            </div>

            <!-- Category Filter Pills -->
            <div id="pos-category-pills" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"></div>

            <div id="pos-catalog-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto pr-1"></div>
          </div>
        </div>

        <!-- Right: Cart & Checkout -->
        <div class="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div class="card-elevated rounded-2xl p-5 space-y-4">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3">
              <div class="flex items-center gap-2">
                <span class="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <i data-lucide="receipt" class="w-4 h-4"></i>
                </span>
                <div>
                  <h2 class="font-bold text-slate-900 text-sm tracking-tight leading-tight">Nota Penjualan</h2>
                  <div id="pos-cart-count" class="text-[11px] text-slate-500">0 item dipilih</div>
                </div>
              </div>
              <button onclick="clearPosCart()" class="text-xs text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg font-semibold transition-colors">Kosongkan</button>
            </div>

            <!-- Customer Type Toggle -->
            <div>
              <label class="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Tipe Pelanggan</label>
              <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
                <button type="button" id="btn-cust-umum" onclick="setPosCustomerType('UMUM')" class="py-2 px-3 rounded-lg text-xs font-semibold transition-all">
                  Pasien / Umum (+30%)
                </button>
                <button type="button" id="btn-cust-mitra" onclick="setPosCustomerType('MITRA')" class="py-2 px-3 rounded-lg text-xs font-semibold transition-all">
                  Dokter / Apotek (+25% / Khusus)
                </button>
              </div>
            </div>

            <!-- Partner Selector (for MITRA) -->
            <div id="pos-partner-box" class="hidden space-y-2 p-3.5 rounded-xl bg-gradient-to-br from-teal-50/80 to-emerald-50/50 border border-teal-200/80">
              <div class="flex items-center justify-between">
                <label class="text-xs font-bold text-teal-900">Pilih Dokter / Apotek *</label>
                <button type="button" onclick="openQuickPartnerModal()" class="text-xs font-semibold text-teal-700 hover:underline">+ Tambah Mitra</button>
              </div>
              <div class="relative">
                <i data-lucide="search" class="w-3.5 h-3.5 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2"></i>
                <input id="pos-partner-search" type="text" placeholder="Cari nama dokter / apotek..." oninput="filterPosPartnerOptions()" class="w-full pl-8 pr-3 py-1.5 text-xs border border-teal-200 rounded-xl bg-white" />
              </div>
              <select id="pos-partner-select" onchange="onPosPartnerChange()" class="w-full px-3 py-2 text-xs border border-teal-200 rounded-xl bg-white">
                <option value="">-- Pilih Mitra B2B (${posPartners.length} tersedia) --</option>
                ${posPartners.map((p) => `<option value="${p.id}">[${p.partner_type}] ${escapeHtml(p.name)} (${escapeHtml(p.pic_name)})</option>`).join('')}
              </select>
              <div id="pos-partner-price-info" class="text-[11px] text-teal-800 hidden"></div>
            </div>

            <!-- Cart Items -->
            <div class="space-y-2 max-h-64 overflow-y-auto pr-0.5" id="pos-cart-items"></div>

            <!-- Totals & Discount -->
            <div class="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-2 text-xs">
              <div class="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span id="pos-subtotal" class="font-semibold text-slate-900 tabular-nums">Rp 0</span>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="text-slate-600">Diskon (Rp)</span>
                <input id="pos-discount" type="number" min="0" value="0" oninput="updatePosSummary()" class="w-32 text-right px-2.5 py-1 border border-slate-200 rounded-lg text-xs bg-white font-medium" />
              </div>
              <div class="flex justify-between items-center text-[15px] font-extrabold text-slate-900 pt-2 border-t border-slate-200/80">
                <span>Total Tagihan</span>
                <span id="pos-total" class="text-teal-700 tabular-nums">Rp 0</span>
              </div>
            </div>

            <!-- Payment Scheme -->
            <div class="space-y-3 pt-1">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-semibold text-slate-700 mb-1">Tanggal Transaksi</label>
                  <input id="pos-date" type="date" value="${todayISO()}" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-700 mb-1">Skema Pembayaran</label>
                  <select id="pos-scheme" onchange="togglePosSchemeFields()" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
                    <option value="CASH">Cash (Lunas)</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-semibold text-slate-700 mb-1">Metode Bayar</label>
                  <select id="pos-method" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
                    <option value="Cash">Cash</option>
                    <option value="Transfer">Transfer</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
                <div id="pos-due-date-wrap" class="hidden">
                  <label class="block text-[11px] font-semibold text-slate-700 mb-1">Jatuh Tempo *</label>
                  <input id="pos-due-date" type="date" class="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
                </div>
              </div>

              <div id="pos-dp-wrap" class="hidden">
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">DP / Uang Muka (Opsional)</label>
                <input id="pos-dp" type="number" min="0" value="0" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" placeholder="Masukkan nominal DP (Rp)" />
              </div>

              <div>
                <label class="block text-[11px] font-semibold text-slate-700 mb-1">Catatan (Opsional)</label>
                <input id="pos-notes" type="text" placeholder="Catatan nota / resep..." class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
              </div>

              <button id="pos-submit-btn" onclick="submitPosSale()" class="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold text-sm shadow-lg shadow-teal-600/20 transition-all active:scale-[0.99] flex items-center justify-center gap-2">
                <i data-lucide="check-circle" class="w-4 h-4"></i>
                <span id="pos-submit-label">Simpan Transaksi</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    renderPosCategoryPills();
    setPosCustomerType(posCustomerType);
    renderPosCatalog();
    renderPosCart();
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    container.innerHTML = `<div class="p-6 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function renderPosCategoryPills() {
  const wrap = document.getElementById('pos-category-pills');
  if (!wrap) return;
  const cats = [...new Set(posMedicines.map((m) => m.category || 'Lainnya'))].sort();
  if (posCategoryFilter !== 'ALL' && !cats.includes(posCategoryFilter)) {
    posCategoryFilter = 'ALL';
  }
  const allCats = ['ALL', ...cats];
  wrap.innerHTML = allCats
    .map((cat) => {
      const active = posCategoryFilter === cat;
      const label = cat === 'ALL' ? 'Semua' : cat;
      return `
        <button type="button" onclick="setPosCategoryFilter('${escapeHtml(cat).replace(/'/g, "\\'")}')"
          class="px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all border ${
            active
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300 hover:text-teal-700'
          }">
          ${escapeHtml(label)}
        </button>
      `;
    })
    .join('');
}

function setPosCategoryFilter(cat) {
  posCategoryFilter = cat;
  posCatalogLimit = 60;
  renderPosCategoryPills();
  renderPosCatalog();
}

function loadMorePosCatalog() {
  posCatalogLimit += 60;
  renderPosCatalog();
}

function getPosPriceInfo(med) {
  if (posCustomerType === 'MITRA') {
    if (posSelectedPartnerId && posPartnerPrices[med.id] !== undefined) {
      return { price: posPartnerPrices[med.id], source: 'CUSTOM' };
    }
    return { price: med.wholesale_price, source: 'DEFAULT' };
  }
  return { price: med.retail_price, source: 'UMUM' };
}

function recalculatePosCartPrices() {
  posCart.forEach((item) => {
    const med = posMedicines.find((m) => m.id === item.medicine_id);
    if (med) {
      const info = getPosPriceInfo(med);
      item.unit_price = info.price;
      item.price_source = info.source;
    }
  });
}

function filterPosPartnerOptions() {
  const sel = document.getElementById('pos-partner-select');
  if (!sel) return;
  const q = (document.getElementById('pos-partner-search')?.value || '').toLowerCase().trim();
  const currentVal = sel.value;
  const matches = posPartners.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.pic_name.toLowerCase().includes(q) ||
      p.partner_type.toLowerCase().includes(q)
  );
  sel.innerHTML =
    `<option value="">-- Pilih Mitra B2B (${matches.length} ditemukan) --</option>` +
    matches
      .map(
        (p) =>
          `<option value="${p.id}" ${String(p.id) === String(currentVal) ? 'selected' : ''}>[${p.partner_type}] ${escapeHtml(p.name)} (${escapeHtml(p.pic_name)})</option>`
      )
      .join('');
}

async function onPosPartnerChange() {
  const sel = document.getElementById('pos-partner-select');
  const partnerId = sel && sel.value ? Number(sel.value) : null;
  posSelectedPartnerId = partnerId;
  posPartnerPrices = {};

  const infoEl = document.getElementById('pos-partner-price-info');
  if (!partnerId) {
    if (infoEl) infoEl.classList.add('hidden');
    recalculatePosCartPrices();
    renderPosCatalog();
    renderPosCart();
    return;
  }

  try {
    const data = await apiFetch(`/api/partners/${partnerId}/prices`);
    let customCount = 0;
    (data.items || []).forEach((row) => {
      if (row.custom_price !== null && row.custom_price !== undefined) {
        posPartnerPrices[row.medicine_id] = row.custom_price;
        customCount += 1;
      }
    });
    if (infoEl) {
      infoEl.classList.remove('hidden');
      infoEl.innerHTML =
        customCount > 0
          ? `<span class="inline-flex items-center gap-1.5 font-semibold px-2 py-1 rounded-lg bg-white/80 border border-teal-200"><i data-lucide="tags" class="w-3 h-3 text-teal-600"></i> ${customCount} harga khusus mitra aktif &amp; diterapkan otomatis.</span>`
          : `<span>Mitra ini menggunakan harga grosir/dokter default.</span>`;
      if (window.lucide) lucide.createIcons();
    }
  } catch (err) {
    showToast(`Gagal memuat harga khusus mitra: ${err.message}`, 'error');
  }

  recalculatePosCartPrices();
  renderPosCatalog();
  renderPosCart();
}

function setPosCustomerType(type) {
  posCustomerType = type;
  const btnUmum = document.getElementById('btn-cust-umum');
  const btnMitra = document.getElementById('btn-cust-mitra');
  const partnerBox = document.getElementById('pos-partner-box');
  const schemeSel = document.getElementById('pos-scheme');

  if (type === 'UMUM') {
    btnUmum.className = 'py-2 px-3 rounded-lg text-xs font-bold bg-white text-teal-700 shadow-sm';
    btnMitra.className = 'py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900';
    partnerBox.classList.add('hidden');
    schemeSel.innerHTML = `<option value="CASH">Cash / Lunas</option>`;
    posSelectedPartnerId = null;
    posPartnerPrices = {};
  } else {
    btnMitra.className = 'py-2 px-3 rounded-lg text-xs font-bold bg-white text-teal-700 shadow-sm';
    btnUmum.className = 'py-2 px-3 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900';
    partnerBox.classList.remove('hidden');
    schemeSel.innerHTML = `
      <option value="CASH">Cash (Lunas di tempat)</option>
      <option value="CREDIT">Credit / Tempo</option>
      <option value="CICIL">Cicil / Angsuran</option>
    `;
  }

  recalculatePosCartPrices();
  togglePosSchemeFields();
  renderPosCatalog();
  renderPosCart();
}

function togglePosSchemeFields() {
  const scheme = document.getElementById('pos-scheme')?.value || 'CASH';
  const dueWrap = document.getElementById('pos-due-date-wrap');
  const dpWrap = document.getElementById('pos-dp-wrap');
  if (scheme === 'CASH') {
    dueWrap.classList.add('hidden');
    dpWrap.classList.add('hidden');
  } else if (scheme === 'CREDIT') {
    dueWrap.classList.remove('hidden');
    dpWrap.classList.add('hidden');
  } else {
    dueWrap.classList.remove('hidden');
    dpWrap.classList.remove('hidden');
  }
}

function renderPosCatalog() {
  const grid = document.getElementById('pos-catalog-grid');
  if (!grid) return;
  const q = (document.getElementById('pos-med-search')?.value || '').toLowerCase().trim();
  const filtered = posMedicines.filter((m) => {
    const matchCat = posCategoryFilter === 'ALL' || (m.category || 'Lainnya') === posCategoryFilter;
    const matchQ =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.sku.toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="sm:col-span-2 py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">Tidak ada obat yang cocok dengan filter atau pencarian.</div>`;
    return;
  }

  const shown = filtered.slice(0, posCatalogLimit);
  const remaining = filtered.length - shown.length;

  const cardsHtml = shown
    .map((m) => {
      const priceInfo = getPosPriceInfo(m);
      const disabled = m.stock <= 0 || m.is_expired;
      const inCart = posCart.find((c) => c.medicine_id === m.id);
      const cardCls = disabled
        ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
        : inCart
        ? 'bg-teal-50/25 border-teal-500 ring-2 ring-teal-500/30 shadow-sm'
        : 'bg-white border-slate-200/90 hover:border-teal-400 hover:shadow-md hover:-translate-y-0.5';

      return `
        <button type="button" ${disabled ? 'disabled' : `onclick="addToPosCart(${m.id})"`}
          class="relative text-left p-3.5 rounded-2xl border transition-all duration-150 ${cardCls}">
          ${
            inCart
              ? `<span class="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold shadow-sm tabular-nums">${inCart.quantity} di keranjang</span>`
              : ''
          }
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-bold text-xs text-slate-900 line-clamp-2 leading-snug">${escapeHtml(m.name)}</div>
              <div class="text-[11px] text-slate-500 mt-0.5 truncate">${escapeHtml(m.category || 'Lainnya')} &bull; ${escapeHtml(m.unit)}</div>
            </div>
            ${medicineStatusBadge(m.status)}
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <div class="flex items-center gap-1.5">
              <span class="font-extrabold text-teal-700 tabular-nums">${formatRp(priceInfo.price)}</span>
              ${
                priceInfo.source === 'CUSTOM'
                  ? `<span class="px-1.5 py-0.5 rounded-md bg-teal-100/80 text-teal-800 border border-teal-200 text-[10px] font-bold">Khusus</span>`
                  : ''
              }
            </div>
            <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium tabular-nums">Stok: <b>${m.stock}</b></span>
          </div>
        </button>
      `;
    })
    .join('');

  grid.innerHTML =
    cardsHtml +
    (remaining > 0
      ? `<div class="sm:col-span-2 pt-1 flex justify-center">
          <button type="button" onclick="loadMorePosCatalog()" class="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm">
            Tampilkan 60 Obat Lagi (sisa ${remaining})
          </button>
        </div>`
      : '');
}

function addToPosCart(medId) {
  const med = posMedicines.find((m) => m.id === medId);
  if (!med) return;
  const existing = posCart.find((c) => c.medicine_id === medId);
  if (existing) {
    if (existing.quantity + 1 > med.stock) {
      showToast(`Stok ${med.name} hanya tersisa ${med.stock} ${med.unit}.`, 'error');
      return;
    }
    existing.quantity += 1;
  } else {
    const priceInfo = getPosPriceInfo(med);
    posCart.push({
      medicine_id: med.id,
      name: med.name,
      unit: med.unit,
      max_stock: med.stock,
      unit_price: priceInfo.price,
      price_source: priceInfo.source,
      quantity: 1,
    });
  }
  renderPosCatalog();
  renderPosCart();
}

function adjustCartQty(idx, delta) {
  const item = posCart[idx];
  if (!item) return;
  updateCartQty(idx, item.quantity + delta);
}

function updateCartPrice(idx, val) {
  const item = posCart[idx];
  if (!item) return;
  const price = Number(val);
  if (isNaN(price) || price < 0) {
    renderPosCart();
    return;
  }
  item.unit_price = price;
  item.price_source = 'MANUAL';
  renderPosCart();
}

function resetCartItemPrice(idx) {
  const item = posCart[idx];
  if (!item) return;
  const med = posMedicines.find((m) => m.id === item.medicine_id);
  if (!med) return;
  const info = getPosPriceInfo(med);
  item.unit_price = info.price;
  item.price_source = info.source;
  renderPosCart();
}

function posPriceSourceBadge(source) {
  if (source === 'CUSTOM') {
    return '<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">Harga Khusus</span>';
  }
  if (source === 'MANUAL') {
    return '<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Harga Manual</span>';
  }
  if (source === 'DEFAULT') {
    return '<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">Harga Dokter (+25%)</span>';
  }
  return '<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">Harga Umum (+30%)</span>';
}

function updateCartQty(idx, val) {
  const item = posCart[idx];
  if (!item) return;
  const qty = parseInt(val, 10);
  if (isNaN(qty) || qty <= 0) {
    posCart.splice(idx, 1);
  } else if (qty > item.max_stock) {
    showToast(`Maksimal stok tersedia: ${item.max_stock} ${item.unit}.`, 'error');
    item.quantity = item.max_stock;
  } else {
    item.quantity = qty;
  }
  renderPosCatalog();
  renderPosCart();
}

function clearPosCart() {
  posCart = [];
  renderPosCatalog();
  renderPosCart();
}

function renderPosCart() {
  const box = document.getElementById('pos-cart-items');
  if (!box) return;
  const countEl = document.getElementById('pos-cart-count');
  const totalUnits = posCart.reduce((acc, i) => acc + i.quantity, 0);
  if (countEl) {
    countEl.textContent = posCart.length === 0 ? '0 item dipilih' : `${posCart.length} jenis • ${totalUnits} unit`;
  }

  if (posCart.length === 0) {
    box.innerHTML = `
      <div class="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 space-y-1.5">
        <i data-lucide="shopping-bag" class="w-6 h-6 mx-auto text-slate-300"></i>
        <div class="font-medium text-slate-500">Keranjang masih kosong</div>
        <div class="text-[11px]">Klik obat di katalog sebelah kiri untuk memulai</div>
      </div>`;
    if (window.lucide) lucide.createIcons();
  } else {
    box.innerHTML = posCart
      .map(
        (item, idx) => `
      <div class="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-2 hover:border-teal-300/70 transition-colors">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold text-slate-900 truncate">${escapeHtml(item.name)}</div>
            <div class="flex items-center gap-1.5 mt-1 flex-wrap">
              ${posPriceSourceBadge(item.price_source)}
              ${
                item.price_source === 'MANUAL'
                  ? `<button type="button" onclick="resetCartItemPrice(${idx})" title="Kembalikan ke harga otomatis" class="inline-flex items-center gap-0.5 text-[10px] font-semibold text-teal-700 hover:underline"><i data-lucide="rotate-ccw" class="w-2.5 h-2.5"></i>Reset</button>`
                  : ''
              }
            </div>
          </div>
          <button onclick="updateCartQty(${idx}, 0)" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Hapus item"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </div>
        <div class="flex items-center justify-between gap-2">
          <div class="relative flex items-center">
            <span class="text-[10px] font-semibold text-slate-400 absolute left-2 pointer-events-none">Rp</span>
            <input type="number" min="0" step="100" value="${item.unit_price}" onchange="updateCartPrice(${idx}, this.value)" title="Harga satuan (bisa diubah manual)" class="w-24 pl-6 pr-2 py-1 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800" />
          </div>
          <div class="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button type="button" onclick="adjustCartQty(${idx}, -1)" class="w-6 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 font-bold text-xs" title="Kurangi">&minus;</button>
            <input type="number" min="1" max="${item.max_stock}" value="${item.quantity}" onchange="updateCartQty(${idx}, this.value)" class="w-10 h-7 text-center text-xs font-bold border-x border-slate-200 focus:shadow-none focus:ring-0" />
            <button type="button" onclick="adjustCartQty(${idx}, 1)" class="w-6 h-7 flex items-center justify-center text-teal-700 hover:bg-teal-50 font-bold text-xs" title="Tambah">+</button>
          </div>
          <div class="w-20 text-right text-xs font-extrabold text-slate-900 tabular-nums">${formatRp(item.quantity * item.unit_price)}</div>
        </div>
      </div>
    `
      )
      .join('');
    if (window.lucide) lucide.createIcons();
  }
  updatePosSummary();
}

function updatePosSummary() {
  const subtotal = posCart.reduce((acc, i) => acc + i.quantity * i.unit_price, 0);
  const discount = Number(document.getElementById('pos-discount')?.value || 0);
  const total = Math.max(0, subtotal - discount);
  const subEl = document.getElementById('pos-subtotal');
  const totEl = document.getElementById('pos-total');
  const btnLbl = document.getElementById('pos-submit-label');
  if (subEl) subEl.textContent = formatRp(subtotal);
  if (totEl) totEl.textContent = formatRp(total);
  if (btnLbl) {
    btnLbl.textContent = posCart.length > 0 ? `Simpan Transaksi • ${formatRp(total)}` : 'Simpan Transaksi';
  }
}

async function submitPosSale() {
  if (posCart.length === 0) {
    showToast('Keranjang masih kosong.', 'error');
    return;
  }
  const partnerId = posCustomerType === 'MITRA' ? Number(document.getElementById('pos-partner-select').value) : null;
  if (posCustomerType === 'MITRA' && !partnerId) {
    showToast('Silakan pilih Mitra Dokter/Apotek terlebih dahulu.', 'error');
    return;
  }
  const scheme = document.getElementById('pos-scheme').value;
  const dueDate = document.getElementById('pos-due-date').value || null;
  if ((scheme === 'CREDIT' || scheme === 'CICIL') && !dueDate) {
    showToast('Tanggal jatuh tempo wajib diisi untuk skema Tempo/Cicil.', 'error');
    return;
  }

  const payload = {
    sale_date: document.getElementById('pos-date').value || todayISO(),
    customer_type: posCustomerType,
    partner_id: partnerId,
    payment_scheme: scheme,
    payment_method: document.getElementById('pos-method').value,
    discount: Number(document.getElementById('pos-discount').value || 0),
    dp_amount: scheme === 'CICIL' ? Number(document.getElementById('pos-dp').value || 0) : 0,
    due_date: dueDate,
    notes: document.getElementById('pos-notes').value.trim() || null,
    items: posCart.map((c) => ({
      medicine_id: c.medicine_id,
      quantity: c.quantity,
      unit_price: c.unit_price,
    })),
  };

  try {
    const sale = await apiFetch('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
    showToast(`Transaksi ${sale.invoice_number} berhasil disimpan!`);
    posCart = [];
    await renderPOS();
    openInvoicePrintModal(sale.id);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openQuickPartnerModal() {
  const html = `
    <form onsubmit="submitQuickPartner(event)" class="space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tipe Mitra *</label>
          <select name="partner_type" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
            <option value="DOKTER">Dokter / Klinik</option>
            <option value="APOTEK">Apotek</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">No. Telepon / WA *</label>
          <input name="phone" required placeholder="0812-xxxx-xxxx" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Dokter / Apotek *</label>
        <input name="name" required placeholder="Contoh: Apotek Karya Sehat" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nama PIC *</label>
        <input name="pic_name" required placeholder="Nama penanggung jawab" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Alamat *</label>
        <textarea name="address" required rows="2" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"></textarea>
      </div>
      <div class="pt-2 flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Batal</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Simpan Mitra</button>
      </div>
    </form>
  `;
  openModal('Tambah Mitra B2B Baru', html, 'max-w-lg');
}

async function submitQuickPartner(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const created = await apiFetch('/api/partners', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(fd.entries())),
    });
    posPartners.push(created);
    const sel = document.getElementById('pos-partner-select');
    if (sel) {
      const opt = document.createElement('option');
      opt.value = created.id;
      opt.textContent = `[${created.partner_type}] ${created.name} (${created.pic_name})`;
      opt.selected = true;
      sel.appendChild(opt);
    }
    closeModal();
    await onPosPartnerChange();
    showToast(`Mitra ${created.name} berhasil ditambahkan.`);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function openInvoicePrintModal(saleId) {
  openModal('Faktur Penjualan / Invoice', '<div class="py-8 text-center text-sm text-slate-400">Memuat faktur...</div>', 'max-w-2xl');
  try {
    const s = await apiFetch(`/api/sales/${saleId}`);
    const html = `
      <div class="space-y-4">
        <div class="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <div class="text-lg font-extrabold text-teal-700 tracking-tight">PharmaTrack</div>
            <div class="text-xs text-slate-500">Sistem Manajemen Apotek &amp; Distribusi Obat</div>
          </div>
          <div class="text-right">
            <div class="font-mono font-bold text-sm text-slate-900">${escapeHtml(s.invoice_number)}</div>
            <div class="text-xs text-slate-500">Tanggal: ${formatDateID(s.sale_date)}</div>
            <div class="mt-1">${saleStatusBadge(s.status)}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <div class="text-slate-500">Kepada:</div>
            <div class="font-bold text-slate-900">${escapeHtml(s.partner_name)}</div>
            ${s.partner ? `<div class="text-slate-600">PIC: ${escapeHtml(s.partner.pic_name)} &bull; ${escapeHtml(s.partner.phone)}</div>` : ''}
          </div>
          <div class="text-right">
            <div class="text-slate-500">Skema &amp; Metode:</div>
            <div class="font-semibold text-slate-900">${escapeHtml(s.payment_scheme)} (${escapeHtml(s.payment_method)})</div>
            ${s.due_date ? `<div class="text-rose-600 font-medium">Jatuh Tempo: ${formatDateID(s.due_date)}</div>` : ''}
          </div>
        </div>

        <table class="w-full text-xs text-left border-collapse">
          <thead class="bg-slate-100 text-slate-600">
            <tr>
              <th class="p-2 border border-slate-200">Obat</th>
              <th class="p-2 border border-slate-200 text-center">Qty</th>
              <th class="p-2 border border-slate-200 text-right">Harga</th>
              <th class="p-2 border border-slate-200 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${s.items
              .map(
                (i) => `
              <tr>
                <td class="p-2 border border-slate-200">${escapeHtml(i.medicine_name)}</td>
                <td class="p-2 border border-slate-200 text-center">${i.quantity} ${escapeHtml(i.unit)}</td>
                <td class="p-2 border border-slate-200 text-right tabular-nums">${formatRp(i.unit_price)}</td>
                <td class="p-2 border border-slate-200 text-right font-semibold tabular-nums">${formatRp(i.subtotal)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>

        <div class="flex justify-end">
          <div class="w-64 space-y-1 text-xs tabular-nums">
            <div class="flex justify-between"><span>Subtotal:</span><span>${formatRp(s.subtotal)}</span></div>
            <div class="flex justify-between"><span>Diskon:</span><span>-${formatRp(s.discount)}</span></div>
            <div class="flex justify-between font-bold text-sm border-t border-slate-200 pt-1"><span>Total:</span><span>${formatRp(s.total_amount)}</span></div>
            <div class="flex justify-between text-emerald-700"><span>Terbayar:</span><span>${formatRp(s.paid_amount)}</span></div>
            <div class="flex justify-between text-rose-700 font-semibold"><span>Sisa Tagihan:</span><span>${formatRp(s.remaining_amount)}</span></div>
          </div>
        </div>

        <div class="pt-4 border-t border-slate-200 flex justify-end gap-2 no-print">
          <button onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">Tutup</button>
          <button onclick="printModalContent()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">
            <i data-lucide="printer" class="w-4 h-4"></i>
            Cetak Invoice
          </button>
        </div>
      </div>
    `;
    document.getElementById('modal-body').innerHTML = html;
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    document.getElementById('modal-body').innerHTML = `<div class="text-rose-600 text-sm">${escapeHtml(err.message)}</div>`;
  }
}

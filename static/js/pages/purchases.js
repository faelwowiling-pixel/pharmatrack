// Pembelian Obat (Restock / Supplier) Page
let purchaseMedicines = [];
let purchaseItems = [];

async function renderPurchases() {
  const container = document.getElementById('page-content');
  container.innerHTML = `<div class="py-12 text-center text-slate-500 text-sm">Memuat data pembelian...</div>`;

  try {
    const [meds, history] = await Promise.all([
      apiFetch('/api/medicines'),
      apiFetch('/api/purchases'),
    ]);
    purchaseMedicines = meds;
    if (purchaseItems.length === 0 && meds.length > 0) {
      purchaseItems = [
        {
          medicine_id: meds[0].id,
          quantity: 10,
          buy_price: meds[0].cost_price,
          batch_number: meds[0].batch_number,
          expiry_date: meds[0].expiry_date,
        },
      ];
    }

    container.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Left: Form Restock -->
        <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div class="border-b border-slate-100 pb-3">
            <h2 class="font-bold text-slate-900 text-sm">Catat Pembelian / Restock Supplier</h2>
            <p class="text-xs text-slate-500">Stok, HPP, harga jual (+30% Umum / +25% Dokter), batch &amp; kadaluarsa otomatis diperbarui</p>
          </div>

          <form id="purchase-form" onsubmit="submitPurchaseForm(event)" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Supplier (PBF) *</label>
              <input id="purch-supplier" required placeholder="Contoh: PT Kimia Farma Trading" class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">No. Faktur Supplier *</label>
                <input id="purch-invoice" required placeholder="PBF-2026-001" class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Beli *</label>
                <input id="purch-date" type="date" required value="${todayISO()}" class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500" />
              </div>
            </div>

            <div class="pt-2">
              <div class="flex items-center justify-between mb-2">
                <label class="text-xs font-semibold text-slate-700">Daftar Obat Dibeli</label>
                <button type="button" onclick="addPurchaseRow()" class="text-xs font-semibold text-teal-600 hover:underline">+ Tambah Baris</button>
              </div>
              <div id="purch-items-list" class="space-y-2.5 max-h-72 overflow-y-auto pr-1"></div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan (Opsional)</label>
              <input id="purch-notes" placeholder="Keterangan pembelian..." class="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
            </div>

            <div class="pt-3 border-t border-slate-200 flex items-center justify-between">
              <div class="text-xs text-slate-500">Total Pembelian: <span id="purch-total" class="text-sm font-bold text-slate-900">Rp 0</span></div>
              <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">
                Simpan &amp; Tambah Stok
              </button>
            </div>
          </form>
        </div>

        <!-- Right: Purchase History -->
        <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200">
            <h2 class="font-bold text-slate-900 text-sm">Riwayat Pembelian Supplier</h2>
            <p class="text-xs text-slate-500">Daftar faktur restock yang telah masuk ke stok gudang</p>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th class="px-4 py-3">Tanggal</th>
                  <th class="px-4 py-3">Supplier &amp; Faktur</th>
                  <th class="px-4 py-3">Item Obat</th>
                  <th class="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  history.length === 0
                    ? `<tr><td colspan="4" class="px-4 py-8 text-center text-slate-400 text-xs">Belum ada riwayat pembelian.</td></tr>`
                    : history
                        .map(
                          (p) => `
                    <tr class="hover:bg-slate-50/70 align-top">
                      <td class="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">${formatDateID(p.purchase_date)}</td>
                      <td class="px-4 py-3">
                        <div class="font-semibold text-xs text-slate-900">${escapeHtml(p.supplier_name)}</div>
                        <div class="font-mono text-[11px] text-slate-500">${escapeHtml(p.supplier_invoice)}</div>
                      </td>
                      <td class="px-4 py-3 text-xs text-slate-700 space-y-1">
                        ${p.items
                          .map(
                            (i) =>
                              `<div>&bull; ${escapeHtml(i.medicine_name)} (<b>${i.quantity}</b> ${escapeHtml(i.unit)} @ ${formatRp(i.buy_price)})</div>`
                          )
                          .join('')}
                      </td>
                      <td class="px-4 py-3 text-right font-bold text-xs text-slate-900 whitespace-nowrap">${formatRp(p.total_amount)}</td>
                    </tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    renderPurchaseRows();
  } catch (err) {
    container.innerHTML = `<div class="p-6 bg-rose-50 text-rose-700 rounded-xl text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function addPurchaseRow() {
  if (purchaseMedicines.length === 0) return;
  const m = purchaseMedicines[0];
  purchaseItems.push({
    medicine_id: m.id,
    quantity: 10,
    buy_price: m.cost_price,
    batch_number: m.batch_number,
    expiry_date: m.expiry_date,
  });
  renderPurchaseRows();
}

function removePurchaseRow(idx) {
  purchaseItems.splice(idx, 1);
  renderPurchaseRows();
}

function onPurchaseMedChange(idx, medId) {
  const med = purchaseMedicines.find((m) => m.id === Number(medId));
  if (!med) return;
  purchaseItems[idx].medicine_id = med.id;
  purchaseItems[idx].buy_price = med.cost_price;
  purchaseItems[idx].batch_number = med.batch_number;
  purchaseItems[idx].expiry_date = med.expiry_date;
  renderPurchaseRows();
}

function updatePurchaseField(idx, field, val) {
  if (!purchaseItems[idx]) return;
  purchaseItems[idx][field] = field === 'quantity' ? parseInt(val || 0, 10) : field === 'buy_price' ? Number(val || 0) : val;
  updatePurchaseTotal();
}

function updatePurchaseTotal() {
  const total = purchaseItems.reduce((acc, i) => acc + (Number(i.quantity) || 0) * (Number(i.buy_price) || 0), 0);
  const el = document.getElementById('purch-total');
  if (el) el.textContent = formatRp(total);
}

function renderPurchaseRows() {
  const box = document.getElementById('purch-items-list');
  if (!box) return;
  box.innerHTML = purchaseItems
    .map(
      (row, idx) => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
      <div class="flex items-center gap-2">
        <select onchange="onPurchaseMedChange(${idx}, this.value)" class="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white">
          ${purchaseMedicines.map((m) => `<option value="${m.id}" ${m.id === row.medicine_id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
        ${
          purchaseItems.length > 1
            ? `<button type="button" onclick="removePurchaseRow(${idx})" class="p-1 text-rose-500 hover:bg-rose-50 rounded"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>`
            : ''
        }
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label class="block text-[10px] text-slate-500">Qty</label>
          <input type="number" min="1" value="${row.quantity}" oninput="updatePurchaseField(${idx}, 'quantity', this.value)" class="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white" />
        </div>
        <div>
          <label class="block text-[10px] text-slate-500">Harga Beli</label>
          <input type="number" min="0" step="100" value="${row.buy_price}" oninput="updatePurchaseField(${idx}, 'buy_price', this.value)" class="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white" />
        </div>
        <div>
          <label class="block text-[10px] text-slate-500">Batch Baru</label>
          <input type="text" value="${escapeHtml(row.batch_number)}" oninput="updatePurchaseField(${idx}, 'batch_number', this.value)" class="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white" />
        </div>
        <div>
          <label class="block text-[10px] text-slate-500">Exp Baru</label>
          <input type="date" value="${row.expiry_date}" oninput="updatePurchaseField(${idx}, 'expiry_date', this.value)" class="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white" />
        </div>
      </div>
    </div>
  `
    )
    .join('');
  if (window.lucide) lucide.createIcons();
  updatePurchaseTotal();
}

async function submitPurchaseForm(e) {
  e.preventDefault();
  if (purchaseItems.length === 0) {
    showToast('Tambahkan minimal 1 item obat.', 'error');
    return;
  }
  const payload = {
    supplier_name: document.getElementById('purch-supplier').value.trim(),
    supplier_invoice: document.getElementById('purch-invoice').value.trim(),
    purchase_date: document.getElementById('purch-date').value,
    notes: document.getElementById('purch-notes').value.trim() || null,
    items: purchaseItems,
  };

  try {
    await apiFetch('/api/purchases', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Pembelian & restock stok berhasil dicatat!');
    purchaseItems = [];
    renderPurchases();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

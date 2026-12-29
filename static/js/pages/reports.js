// Laporan, Rekapitulasi & Cetak Page
let activeReportTab = 'sales'; // sales | purchases | recap | receivables
let lastReportData = null;

async function renderReports(tab = activeReportTab) {
  activeReportTab = tab;
  const container = document.getElementById('page-content');

  // Default date range: first day of current year/month or last 90 days
  const today = todayISO();
  const firstMonth = today.slice(0, 8) + '01';

  container.innerHTML = `
    <div class="space-y-5">
      <!-- Print-only Letterhead -->
      <div class="print-only border-b-2 border-slate-800 pb-3 mb-4">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xl font-bold text-slate-900">PharmaTrack — Laporan Resmi</div>
            <div class="text-xs text-slate-600">Sistem Manajemen Stok, Penjualan, Pembelian &amp; Piutang Obat</div>
          </div>
          <div class="text-right text-xs text-slate-600">
            <div>Dicetak: ${formatDateID(today)}</div>
            <div id="print-period-label">Periode: -</div>
          </div>
        </div>
      </div>

      <!-- Tabs & Actions (Hidden on Print) -->
      <div class="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button onclick="switchReportTab('sales')" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'sales' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}">Laporan Penjualan</button>
            <button onclick="switchReportTab('purchases')" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'purchases' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}">Laporan Pembelian</button>
            <button onclick="switchReportTab('recap')" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'recap' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}">Rekapitulasi</button>
            <button onclick="switchReportTab('receivables')" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'receivables' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'}">Piutang Mitra</button>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="exportActiveReportCSV()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold">
              <i data-lucide="download" class="w-4 h-4 text-emerald-600"></i>
              <span>Export CSV / Excel</span>
            </button>
            <button onclick="window.print()" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm">
              <i data-lucide="printer" class="w-4 h-4"></i>
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        <!-- Filters -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Dari Tanggal</label>
            <input id="rep-start" type="date" value="${firstMonth}" onchange="loadReportData()" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
            <input id="rep-end" type="date" value="${today}" onchange="loadReportData()" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Tipe Pelanggan</label>
            <select id="rep-cust" onchange="loadReportData()" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="ALL">Semua (Umum &amp; Mitra)</option>
              <option value="UMUM">Pasien / Umum</option>
              <option value="MITRA">Dokter / Apotek (B2B)</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Metode / Skema</label>
            <select id="rep-scheme" onchange="loadReportData()" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white">
              <option value="ALL">Semua Skema</option>
              <option value="CASH">Cash (Lunas)</option>
              <option value="CREDIT">Credit / Tempo</option>
              <option value="CICIL">Cicil / Angsuran</option>
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-500 mb-1">Cari Supplier (Pembelian)</label>
            <input id="rep-supplier" type="text" placeholder="Nama supplier..." oninput="loadReportData()" class="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-xl" />
          </div>
        </div>
      </div>

      <!-- Report Output -->
      <div id="report-output" class="space-y-5">
        <div class="py-10 text-center text-slate-400 text-sm">Memuat laporan...</div>
      </div>

      <!-- Print-only Signature Footer -->
      <div class="print-only pt-8 mt-6">
        <div class="grid grid-cols-2 gap-8 text-xs text-center">
          <div>
            <div class="mb-14">Dibuat Oleh,</div>
            <div class="font-semibold border-t border-slate-400 pt-1 inline-block px-8">Admin / Kasir PharmaTrack</div>
          </div>
          <div>
            <div class="mb-14">Disetujui Oleh,</div>
            <div class="font-semibold border-t border-slate-400 pt-1 inline-block px-8">Apoteker Penanggung Jawab</div>
          </div>
        </div>
      </div>
    </div>
  `;

  if (window.lucide) lucide.createIcons();
  await loadReportData();
}

function switchReportTab(tab) {
  renderReports(tab);
}

async function loadReportData() {
  const start = document.getElementById('rep-start')?.value || '';
  const end = document.getElementById('rep-end')?.value || '';
  const cust = document.getElementById('rep-cust')?.value || 'ALL';
  const scheme = document.getElementById('rep-scheme')?.value || 'ALL';
  const supplier = document.getElementById('rep-supplier')?.value || '';

  const printPeriod = document.getElementById('print-period-label');
  if (printPeriod) {
    printPeriod.textContent = `Periode: ${start ? formatDateID(start) : 'Awal'} s/d ${end ? formatDateID(end) : 'Sekarang'}`;
  }

  const params = new URLSearchParams();
  if (start) params.set('start_date', start);
  if (end) params.set('end_date', end);
  if (cust !== 'ALL') params.set('customer_type', cust);
  if (scheme !== 'ALL') params.set('payment_scheme', scheme);
  if (supplier) params.set('supplier', supplier);

  const out = document.getElementById('report-output');
  try {
    lastReportData = await apiFetch(`/api/reports/summary?${params.toString()}`);
    renderActiveReportView(out, lastReportData);
  } catch (err) {
    out.innerHTML = `<div class="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function renderActiveReportView(out, data) {
  if (activeReportTab === 'sales') {
    const s = data.sales_summary;
    out.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Total Omzet</div><div class="text-lg font-bold text-slate-900 mt-1">${formatRp(s.total_omzet)}</div></div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Total Terbayar</div><div class="text-lg font-bold text-emerald-700 mt-1">${formatRp(s.total_terbayar)}</div></div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Total Piutang</div><div class="text-lg font-bold text-rose-600 mt-1">${formatRp(s.total_piutang)}</div></div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Estimasi Laba Kotor</div><div class="text-lg font-bold text-teal-700 mt-1">${formatRp(s.total_laba_kotor)}</div></div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Rincian Transaksi Penjualan (${s.count} Faktur)</div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th class="px-4 py-2.5">Tanggal</th>
                <th class="px-4 py-2.5">No. Faktur</th>
                <th class="px-4 py-2.5">Pelanggan</th>
                <th class="px-4 py-2.5">Skema</th>
                <th class="px-4 py-2.5 text-right">Total</th>
                <th class="px-4 py-2.5 text-right">Terbayar</th>
                <th class="px-4 py-2.5 text-right">Sisa</th>
                <th class="px-4 py-2.5">Status</th>
                <th class="px-4 py-2.5 text-right no-print">Nota</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${
                data.sales_rows.length === 0
                  ? '<tr><td colspan="9" class="px-4 py-8 text-center text-slate-400">Tidak ada data penjualan pada periode ini.</td></tr>'
                  : data.sales_rows
                      .map(
                        (r) => `
                    <tr>
                      <td class="px-4 py-2.5 whitespace-nowrap">${formatDateID(r.sale_date)}</td>
                      <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(r.invoice_number)}</td>
                      <td class="px-4 py-2.5">${escapeHtml(r.partner_name)}</td>
                      <td class="px-4 py-2.5">${escapeHtml(r.payment_scheme)} (${escapeHtml(r.payment_method)})</td>
                      <td class="px-4 py-2.5 text-right font-semibold">${formatRp(r.total_amount)}</td>
                      <td class="px-4 py-2.5 text-right text-emerald-700">${formatRp(r.paid_amount)}</td>
                      <td class="px-4 py-2.5 text-right text-rose-600 font-semibold">${formatRp(r.remaining_amount)}</td>
                      <td class="px-4 py-2.5">${saleStatusBadge(r.status)}</td>
                      <td class="px-4 py-2.5 text-right no-print">
                        <button onclick="openInvoicePrintModal(${r.id})" class="text-teal-600 hover:underline font-semibold">Cetak</button>
                      </td>
                    </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (activeReportTab === 'purchases') {
    const p = data.purchases_summary;
    out.innerHTML = `
      <div class="grid grid-cols-2 gap-4">
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Jumlah Faktur Restock</div><div class="text-lg font-bold text-slate-900 mt-1">${p.count} Faktur</div></div>
        <div class="bg-white p-4 rounded-2xl border border-slate-200"><div class="text-xs text-slate-500">Total Pengeluaran Pembelian</div><div class="text-lg font-bold text-rose-600 mt-1">${formatRp(p.total_pengeluaran)}</div></div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Rincian Pembelian Supplier</div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th class="px-4 py-2.5">Tanggal</th>
                <th class="px-4 py-2.5">No. Faktur Supplier</th>
                <th class="px-4 py-2.5">Nama Supplier</th>
                <th class="px-4 py-2.5 text-center">Jumlah Item / Unit</th>
                <th class="px-4 py-2.5 text-right">Total Pembelian</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${
                data.purchase_rows.length === 0
                  ? '<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Tidak ada pembelian pada periode ini.</td></tr>'
                  : data.purchase_rows
                      .map(
                        (r) => `
                    <tr>
                      <td class="px-4 py-2.5">${formatDateID(r.purchase_date)}</td>
                      <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(r.supplier_invoice)}</td>
                      <td class="px-4 py-2.5 font-medium">${escapeHtml(r.supplier_name)}</td>
                      <td class="px-4 py-2.5 text-center">${r.item_count} SKU (${r.total_units} unit)</td>
                      <td class="px-4 py-2.5 text-right font-bold">${formatRp(r.total_amount)}</td>
                    </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (activeReportTab === 'recap') {
    const rec = data.recap;
    out.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div>
          <h3 class="font-bold text-slate-900 text-base">Rekapitulasi Arus Barang &amp; Keuangan</h3>
          <p class="text-xs text-slate-500">Ringkasan uang masuk (cash-in), piutang beredar, pengeluaran pembelian, dan mutasi unit stok</p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-xs text-emerald-800 font-semibold">Uang Masuk (Cash-In)</div>
            <div class="text-xl font-bold text-emerald-700 mt-1">${formatRp(rec.cash_in)}</div>
          </div>
          <div class="p-4 rounded-xl bg-rose-50 border border-rose-200">
            <div class="text-xs text-rose-800 font-semibold">Pengeluaran Pembelian</div>
            <div class="text-xl font-bold text-rose-700 mt-1">${formatRp(rec.total_pembelian)}</div>
          </div>
          <div class="p-4 rounded-xl bg-sky-50 border border-sky-200">
            <div class="text-xs text-sky-800 font-semibold">Total Piutang Beredar</div>
            <div class="text-xl font-bold text-sky-700 mt-1">${formatRp(rec.total_piutang_beredar)}</div>
          </div>
        </div>
        <table class="w-full text-xs text-left border-collapse">
          <thead class="bg-slate-50 text-slate-600 uppercase">
            <tr>
              <th class="p-3 border border-slate-200">Indikator Rekapitulasi</th>
              <th class="p-3 border border-slate-200 text-right">Nilai</th>
            </tr>
          </thead>
          <tbody>
            <tr><td class="p-3 border border-slate-200">Total Unit Barang Masuk (Restock / Saldo Awal)</td><td class="p-3 border border-slate-200 text-right font-bold text-emerald-700">+${rec.units_in} unit</td></tr>
            <tr><td class="p-3 border border-slate-200">Total Unit Barang Keluar (Penjualan)</td><td class="p-3 border border-slate-200 text-right font-bold text-rose-700">-${rec.units_out} unit</td></tr>
            <tr><td class="p-3 border border-slate-200">Selisih Arus Kas Bersih (Cash-In dikurangi Pembelian)</td><td class="p-3 border border-slate-200 text-right font-bold">${formatRp(rec.net_cashflow)}</td></tr>
          </tbody>
        </table>
      </div>
    `;
  } else {
    out.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">Laporan Piutang Aktif Dokter / Apotek (${data.receivable_rows.length} Faktur)</div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th class="px-4 py-2.5">No. Faktur</th>
                <th class="px-4 py-2.5">Mitra Dokter / Apotek</th>
                <th class="px-4 py-2.5">Tgl Faktur</th>
                <th class="px-4 py-2.5">Jatuh Tempo</th>
                <th class="px-4 py-2.5 text-right">Total Tagihan</th>
                <th class="px-4 py-2.5 text-right">Terbayar</th>
                <th class="px-4 py-2.5 text-right">Sisa Piutang</th>
                <th class="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${
                data.receivable_rows.length === 0
                  ? '<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Tidak ada piutang aktif saat ini.</td></tr>'
                  : data.receivable_rows
                      .map(
                        (r) => `
                    <tr>
                      <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(r.invoice_number)}</td>
                      <td class="px-4 py-2.5 font-medium">${escapeHtml(r.partner_name)}</td>
                      <td class="px-4 py-2.5">${formatDateID(r.sale_date)}</td>
                      <td class="px-4 py-2.5 ${r.status === 'JATUH_TEMPO' ? 'text-rose-600 font-bold' : ''}">${formatDateID(r.due_date)}</td>
                      <td class="px-4 py-2.5 text-right">${formatRp(r.total_amount)}</td>
                      <td class="px-4 py-2.5 text-right text-emerald-700">${formatRp(r.paid_amount)}</td>
                      <td class="px-4 py-2.5 text-right font-bold text-rose-600">${formatRp(r.remaining_amount)}</td>
                      <td class="px-4 py-2.5">${saleStatusBadge(r.status)}</td>
                    </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
}

function exportActiveReportCSV() {
  if (!lastReportData) return;
  const dateTag = todayISO();
  if (activeReportTab === 'sales') {
    exportToCSV(
      `pharmatrack-penjualan-${dateTag}.csv`,
      ['Tanggal', 'Faktur', 'Pelanggan', 'Skema', 'Metode', 'Total', 'Terbayar', 'Sisa', 'Status'],
      lastReportData.sales_rows.map((r) => [
        r.sale_date,
        r.invoice_number,
        r.partner_name,
        r.payment_scheme,
        r.payment_method,
        r.total_amount,
        r.paid_amount,
        r.remaining_amount,
        r.status,
      ])
    );
  } else if (activeReportTab === 'purchases') {
    exportToCSV(
      `pharmatrack-pembelian-${dateTag}.csv`,
      ['Tanggal', 'Faktur Supplier', 'Supplier', 'Jumlah SKU', 'Total Unit', 'Total Pembelian'],
      lastReportData.purchase_rows.map((r) => [
        r.purchase_date,
        r.supplier_invoice,
        r.supplier_name,
        r.item_count,
        r.total_units,
        r.total_amount,
      ])
    );
  } else if (activeReportTab === 'recap') {
    const rec = lastReportData.recap;
    exportToCSV(
      `pharmatrack-rekapitulasi-${dateTag}.csv`,
      ['Indikator', 'Nilai'],
      [
        ['Uang Masuk (Cash-In)', rec.cash_in],
        ['Pengeluaran Pembelian', rec.total_pembelian],
        ['Total Piutang Beredar', rec.total_piutang_beredar],
        ['Unit Barang Masuk', rec.units_in],
        ['Unit Barang Keluar', rec.units_out],
        ['Selisih Arus Kas Bersih', rec.net_cashflow],
      ]
    );
  } else {
    exportToCSV(
      `pharmatrack-piutang-${dateTag}.csv`,
      ['Faktur', 'Mitra', 'Tanggal Faktur', 'Jatuh Tempo', 'Total Tagihan', 'Terbayar', 'Sisa Piutang', 'Status'],
      lastReportData.receivable_rows.map((r) => [
        r.invoice_number,
        r.partner_name,
        r.sale_date,
        r.due_date || '-',
        r.total_amount,
        r.paid_amount,
        r.remaining_amount,
        r.status,
      ])
    );
  }
  showToast('File CSV berhasil diunduh.');
}

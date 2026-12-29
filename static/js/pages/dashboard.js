// Dashboard Overview Page
let dashboardTrendChart = null;
let dashboardTopChart = null;
let currentTrendMode = 'monthly';

async function renderDashboard(trendMode = currentTrendMode) {
  currentTrendMode = trendMode;
  const container = document.getElementById('page-content');
  container.innerHTML = renderPageSkeleton('default');

  try {
    const data = await apiFetch(`/api/dashboard?trend_mode=${trendMode}`);
    const k = data.kpis;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Quick Actions Strip -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <a href="#pos" class="group card-elevated rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-teal-300 hover:bg-teal-50/30">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shadow-teal-500/25 shrink-0 group-hover:scale-105 transition-transform">
              <i data-lucide="shopping-cart" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 group-hover:text-teal-700 truncate">Buka Kasir</div>
              <div class="text-[11px] text-slate-500 truncate">Penjualan umum &amp; B2B</div>
            </div>
          </a>

          <a href="#purchases" class="group card-elevated rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-sky-300 hover:bg-sky-50/30">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-sm shadow-sky-500/25 shrink-0 group-hover:scale-105 transition-transform">
              <i data-lucide="package-plus" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 group-hover:text-sky-700 truncate">Tambah Stok / Restock</div>
              <div class="text-[11px] text-slate-500 truncate">Faktur masuk supplier</div>
            </div>
          </a>

          <a href="#partners" class="group card-elevated rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-violet-300 hover:bg-violet-50/30">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/25 shrink-0 group-hover:scale-105 transition-transform">
              <i data-lucide="tags" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 group-hover:text-violet-700 truncate">Atur Harga Mitra</div>
              <div class="text-[11px] text-slate-500 truncate">Harga khusus &amp; piutang</div>
            </div>
          </a>

          <a href="#reports" class="group card-elevated rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-amber-300 hover:bg-amber-50/30">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/25 shrink-0 group-hover:scale-105 transition-transform">
              <i data-lucide="file-bar-chart" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 group-hover:text-amber-700 truncate">Rekap &amp; Cetak Laporan</div>
              <div class="text-[11px] text-slate-500 truncate">Laba kotor &amp; export CSV</div>
            </div>
          </a>
        </div>

        <!-- KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div onclick="window.location.hash='#medicines'" class="kpi-card rounded-2xl p-5 cursor-pointer">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total SKU &amp; Stok</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shadow-teal-500/20"><i data-lucide="boxes" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums tracking-tight">${k.total_sku} SKU</div>
            <div class="mt-1 text-xs text-slate-500 tabular-nums">${k.total_units.toLocaleString('id-ID')} total unit tersedia</div>
          </div>

          <div onclick="window.location.hash='#medicines'" class="kpi-card rounded-2xl p-5 cursor-pointer">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Stok Menipis</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/20"><i data-lucide="alert-triangle" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold text-amber-600 tabular-nums tracking-tight">${k.low_stock_count} Item</div>
            <div class="mt-1 text-xs text-slate-500">Perlu segera restock</div>
          </div>

          <div onclick="window.location.hash='#medicines'" class="kpi-card rounded-2xl p-5 cursor-pointer">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Expired &lt; 90 Hari</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm shadow-rose-500/20"><i data-lucide="clock-alert" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-2xl font-extrabold text-rose-600 tabular-nums tracking-tight">${k.expiring_soon_count} Batch</div>
            <div class="mt-1 text-xs text-slate-500">Mendekati / lewat kadaluarsa</div>
          </div>

          <div onclick="window.location.hash='#reports'" class="kpi-card rounded-2xl p-5 cursor-pointer">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Penjualan Bulan Ini</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shadow-emerald-500/20"><i data-lucide="trending-up" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-xl font-extrabold text-slate-900 tabular-nums tracking-tight">${formatRp(k.sales_this_month)}</div>
            <div class="mt-1 text-xs text-slate-500 tabular-nums">Pembelian: <span class="font-semibold text-slate-700">${formatRp(k.purchases_this_month)}</span></div>
          </div>

          <div onclick="window.location.hash='#partners'" class="kpi-card rounded-2xl p-5 cursor-pointer">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Piutang Aktif</span>
              <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-sm shadow-sky-500/20"><i data-lucide="wallet" class="w-4 h-4"></i></span>
            </div>
            <div class="mt-3 text-xl font-extrabold text-sky-700 tabular-nums tracking-tight">${formatRp(k.total_active_receivables)}</div>
            <div class="mt-1 text-xs text-slate-500">Tagihan Dokter &amp; Apotek</div>
          </div>
        </div>

        <!-- Charts Row -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="lg:col-span-2 card-elevated rounded-2xl p-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 class="font-bold text-slate-900 text-sm tracking-tight">Tren Penjualan vs Pembelian</h2>
                <p class="text-xs text-slate-500">Perbandingan omzet penjualan dan pengeluaran restock</p>
              </div>
              <div class="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs">
                <button onclick="renderDashboard('monthly')" class="px-3 py-1 rounded-lg font-semibold transition-all ${trendMode === 'monthly' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">Bulanan</button>
                <button onclick="renderDashboard('weekly')" class="px-3 py-1 rounded-lg font-semibold transition-all ${trendMode === 'weekly' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">Mingguan</button>
              </div>
            </div>
            <div class="h-72">
              <canvas id="trendChart"></canvas>
            </div>
          </div>

          <div class="card-elevated rounded-2xl p-5">
            <div class="mb-4">
              <h2 class="font-bold text-slate-900 text-sm tracking-tight">Top 5 Obat Terlaris</h2>
              <p class="text-xs text-slate-500">Berdasarkan total unit terjual</p>
            </div>
            <div class="h-72">
              <canvas id="topMedicinesChart"></canvas>
            </div>
          </div>
        </div>

        <!-- Due Alerts & Stock/Expiry Alerts -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Widget Jatuh Tempo -->
          <div class="lg:col-span-2 card-elevated rounded-2xl overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
              <div>
                <h2 class="font-bold text-slate-900 text-sm flex items-center gap-2 tracking-tight">
                  <span class="w-7 h-7 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center"><i data-lucide="bell-ring" class="w-4 h-4"></i></span>
                  Tagihan Overdue &amp; Jatuh Tempo (&le; 7 Hari)
                </h2>
                <p class="text-xs text-slate-500 mt-0.5">Segera tindak lanjuti penagihan mitra Dokter/Apotek</p>
              </div>
              <a href="#partners" class="text-xs font-semibold text-teal-600 hover:text-teal-700 px-3 py-1.5 rounded-lg hover:bg-teal-50 transition-colors">Lihat Semua &rarr;</a>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left">
                <thead class="bg-slate-50/90 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/70">
                  <tr>
                    <th class="px-4 py-3">Faktur</th>
                    <th class="px-4 py-3">Mitra</th>
                    <th class="px-4 py-3">Jatuh Tempo</th>
                    <th class="px-4 py-3 text-right">Sisa Tagihan</th>
                    <th class="px-4 py-3">Status</th>
                    <th class="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${
                    data.due_alerts.length === 0
                      ? `<tr><td colspan="6" class="px-4 py-10 text-center text-slate-400 text-xs">Tidak ada tagihan jatuh tempo dalam 7 hari ke depan.</td></tr>`
                      : data.due_alerts
                          .map(
                            (s) => `
                      <tr class="hover:bg-slate-50/80 transition-colors">
                        <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-900">${escapeHtml(s.invoice_number)}</td>
                        <td class="px-4 py-3 text-xs font-medium text-slate-700">${escapeHtml(s.partner_name)}</td>
                        <td class="px-4 py-3 text-xs ${s.days_until_due < 0 ? 'text-rose-600 font-semibold' : 'text-amber-700 font-medium'}">
                          ${formatDateID(s.due_date)}
                          <div class="text-[11px] opacity-90">${s.days_until_due < 0 ? `Lewat ${Math.abs(s.days_until_due)} hari` : s.days_until_due === 0 ? 'Hari ini' : `${s.days_until_due} hari lagi`}</div>
                        </td>
                        <td class="px-4 py-3 text-right text-xs font-bold text-slate-900 tabular-nums">${formatRp(s.remaining_amount)}</td>
                        <td class="px-4 py-3">${saleStatusBadge(s.status)}</td>
                        <td class="px-4 py-3 text-right">
                          <button onclick="openQuickPaymentModal(${s.id}, () => renderDashboard())" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition-colors">
                            Catat Bayar
                          </button>
                        </td>
                      </tr>`
                          )
                          .join('')
                  }
                </tbody>
              </table>
            </div>
          </div>

          <!-- Low Stock & Expiring Soon -->
          <div class="card-elevated rounded-2xl overflow-hidden flex flex-col">
            <div class="px-5 py-4 border-b border-slate-200/80">
              <h2 class="font-bold text-slate-900 text-sm tracking-tight">Peringatan Stok &amp; Kadaluarsa</h2>
              <p class="text-xs text-slate-500 mt-0.5">Obat menipis atau expired &lt; 90 hari</p>
            </div>
            <div class="p-4 space-y-2.5 max-h-96 overflow-y-auto flex-1">
              ${
                data.low_stock_items.length === 0 && data.expiring_items.length === 0
                  ? `<div class="text-center text-slate-400 text-xs py-8">Semua stok &amp; kadaluarsa dalam kondisi aman.</div>`
                  : `
                    ${data.low_stock_items
                      .map(
                        (m) => `
                      <div class="flex items-center justify-between p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 hover:bg-amber-50 transition-colors">
                        <div class="min-w-0 pr-2">
                          <div class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(m.name)}</div>
                          <div class="text-[11px] text-amber-800 mt-0.5">Stok: <b>${m.stock}</b> ${escapeHtml(m.unit)} (Min: ${m.min_stock})</div>
                        </div>
                        ${medicineStatusBadge(m.status)}
                      </div>`
                      )
                      .join('')}
                    ${data.expiring_items
                      .map(
                        (m) => `
                      <div class="flex items-center justify-between p-3 rounded-xl bg-rose-50/70 border border-rose-200/70 hover:bg-rose-50 transition-colors">
                        <div class="min-w-0 pr-2">
                          <div class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(m.name)}</div>
                          <div class="text-[11px] text-rose-700 mt-0.5">Batch ${escapeHtml(m.batch_number)} &bull; Exp: <b>${formatDateID(m.expiry_date)}</b></div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${m.days_to_expiry < 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'} whitespace-nowrap">
                          ${m.days_to_expiry < 0 ? 'Expired' : `${m.days_to_expiry} hr`}
                        </span>
                      </div>`
                      )
                      .join('')}
                  `
              }
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
    renderDashboardCharts(data.trend, data.top_medicines);
  } catch (err) {
    container.innerHTML = `<div class="p-6 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200 text-sm">Gagal memuat dashboard: ${escapeHtml(err.message)}</div>`;
  }
}

function renderDashboardCharts(trend, topMeds) {
  const trendCtx = document.getElementById('trendChart');
  const topCtx = document.getElementById('topMedicinesChart');
  if (dashboardTrendChart) dashboardTrendChart.destroy();
  if (dashboardTopChart) dashboardTopChart.destroy();

  const tooltipCfg = {
    backgroundColor: '#0f172a',
    titleColor: '#f8fafc',
    bodyColor: '#e2e8f0',
    padding: 10,
    cornerRadius: 10,
    displayColors: true,
    boxPadding: 4,
  };

  if (trendCtx && window.Chart) {
    dashboardTrendChart = new Chart(trendCtx, {
      type: 'bar',
      data: {
        labels: trend.map((t) => t.label),
        datasets: [
          {
            label: 'Penjualan',
            data: trend.map((t) => t.sales),
            backgroundColor: '#0d9488',
            hoverBackgroundColor: '#0f766e',
            borderRadius: 8,
            borderSkipped: false,
          },
          {
            label: 'Pembelian (Restock)',
            data: trend.map((t) => t.purchases),
            backgroundColor: '#cbd5e1',
            hoverBackgroundColor: '#94a3b8',
            borderRadius: 8,
            borderSkipped: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, font: { size: 11, weight: '600' }, color: '#475569' },
          },
          tooltip: {
            ...tooltipCfg,
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${formatRp(ctx.raw)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: 'rgba(148, 163, 184, 0.14)' },
            ticks: {
              color: '#64748b',
              font: { size: 11 },
              callback: (v) => (v >= 1000000 ? `Rp ${(v / 1000000).toFixed(1)}jt` : formatRp(v)),
            },
          },
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: { color: '#64748b', font: { size: 11, weight: '500' } },
          },
        },
      },
    });
  }

  if (topCtx && window.Chart) {
    dashboardTopChart = new Chart(topCtx, {
      type: 'bar',
      data: {
        labels: topMeds.map((m) => (m.name.length > 22 ? m.name.slice(0, 22) + '...' : m.name)),
        datasets: [
          {
            label: 'Unit Terjual',
            data: topMeds.map((m) => m.total_qty),
            backgroundColor: ['#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4'],
            borderRadius: 8,
            borderSkipped: false,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipCfg,
            callbacks: {
              label: (ctx) => ` ${ctx.raw} unit terjual`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: 'rgba(148, 163, 184, 0.14)' },
            ticks: { color: '#64748b', font: { size: 11 } },
          },
          y: {
            border: { display: false },
            grid: { display: false },
            ticks: { color: '#334155', font: { size: 11, weight: '500' } },
          },
        },
      },
    });
  }
}

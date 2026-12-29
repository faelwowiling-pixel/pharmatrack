// Main SPA Router & App Bootstrap
const ROUTES = {
  dashboard: {
    title: 'Dashboard Overview',
    subtitle: 'Ringkasan operasional stok, penjualan, pembelian, dan piutang mitra',
    icon: 'layout-dashboard',
    render: () => renderDashboard(),
  },
  medicines: {
    title: 'Master & Stok Obat',
    subtitle: 'Kelola data obat, harga eceran & grosir, batch, kadaluarsa, serta log stok',
    icon: 'pill',
    render: () => renderMedicines(),
  },
  pos: {
    title: 'Kasir & Penjualan',
    subtitle: 'Transaksi penjualan pasien umum & B2B Dokter/Apotek (Cash, Tempo, Cicil)',
    icon: 'shopping-cart',
    render: () => renderPOS(),
  },
  purchases: {
    title: 'Pembelian Obat (Restock)',
    subtitle: 'Pencatatan pembelian dari supplier PBF dengan pembaruan stok otomatis',
    icon: 'package-plus',
    render: () => renderPurchases(),
  },
  partners: {
    title: 'Data Dokter / Apotek & Piutang',
    subtitle: 'Database mitra B2B, daftar harga khusus, pembayaran cicilan, dan pelunasan',
    icon: 'building-2',
    render: () => renderPartners(),
  },
  reports: {
    title: 'Laporan, Rekap & Cetak',
    subtitle: 'Analisis penjualan, pembelian, rekapitulasi arus kas, piutang, cetak & export CSV',
    icon: 'file-bar-chart',
    render: () => renderReports(),
  },
};

function toggleSidebar(open) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !backdrop) return;
  if (open) {
    sidebar.classList.remove('-translate-x-full');
    backdrop.classList.remove('hidden');
  } else {
    sidebar.classList.add('-translate-x-full');
    backdrop.classList.add('hidden');
  }
}

function navigateToHash() {
  const rawHash = window.location.hash.replace('#', '').trim();
  const routeKey = ROUTES[rawHash] ? rawHash : 'dashboard';
  const route = ROUTES[routeKey];

  document.getElementById('page-title').textContent = route.title;
  document.getElementById('page-subtitle').textContent = route.subtitle;

  const iconWrap = document.getElementById('page-icon-wrap');
  if (iconWrap) {
    iconWrap.innerHTML = `<i data-lucide="${route.icon}" class="w-5 h-5"></i>`;
  }

  document.querySelectorAll('.nav-item').forEach((el) => {
    if (el.getAttribute('data-route') === routeKey) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });

  toggleSidebar(false);
  if (window.lucide) lucide.createIcons();
  route.render();
}

document.addEventListener('DOMContentLoaded', () => {
  const dateLabel = document.getElementById('today-date-label');
  if (dateLabel) dateLabel.textContent = formatDateID(todayISO());
  if (window.lucide) lucide.createIcons();
  navigateToHash();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && modalRoot.classList.contains('flex')) {
      closeModal();
    }
  }
});

window.addEventListener('hashchange', navigateToHash);

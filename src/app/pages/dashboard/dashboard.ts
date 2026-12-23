import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { User } from '@supabase/supabase-js';
import { SupabaseService } from '../../core/services/supabase';
import { PwaService } from '../../core/services/pwa';
import { buatLaporanPdfBlob } from '../../core/utils/pdf-export';
import { Squirrel, SquirrelMood } from '../../shared/squirrel/squirrel';

type Jenis = 'pemasukan' | 'pengeluaran';
type FilterJenis = 'semua' | Jenis;
type MenuAktif = 'ringkasan' | 'catat' | 'riwayat' | 'kategori';

interface Kategori {
  id: string;
  nama: string;
  jenis: Jenis;
}

interface Transaksi {
  id: string;
  jenis: Jenis;
  nominal: number;
  dompet: string;
  catatan: string | null;
  tanggal_transaksi: string;
  id_kategori: string | null;
  uang_kategori?: { nama: string } | null;
}

interface GrupHari {
  tanggal: string;
  label: string;
  net: number;
  items: Transaksi[];
}

interface BarKategori {
  nama: string;
  total: number;
  jumlahTx: number;
  persen: number;
  warna: string;
  path: string;
  isFullCircle: boolean;
}

interface TitikTren {
  label: string;
  sublabel: string;
  pemasukan: number;
  pengeluaran: number;
  selisih: number;
}

interface TrenChartData {
  items: TitikTren[];
  maxVal: number;
  ticks: { y: number; label: string }[];
  lineMasuk: string;
  lineKeluar: string;
  areaMasuk: string;
  areaKeluar: string;
  pointsMasuk: { x: number; y: number }[];
  pointsKeluar: { x: number; y: number }[];
  rataMasuk: number;
  rataKeluar: number;
  selisihTerbaik: TitikTren | null;
}

interface SaldoDompet {
  nama: string;
  ikon: string;
  saldo: number;
  jumlahTx: number;
}

interface Toast {
  pesan: string;
  jenis: 'ok' | 'error';
}

interface KonfirmasiHapus {
  jenis: 'transaksi' | 'kategori';
  id: string;
  judul: string;
  detail: string;
}

const WARNA_BAR = ['#FCA5A5', '#BAE6FD', '#FDE047', '#C4B5FD', '#86EFAC', '#FDBA74'];

const KATEGORI_DEFAULT: { nama: string; jenis: Jenis }[] = [
  { nama: 'Makan & Minum', jenis: 'pengeluaran' },
  { nama: 'Transportasi', jenis: 'pengeluaran' },
  { nama: 'Belanja', jenis: 'pengeluaran' },
  { nama: 'Tagihan & Pulsa', jenis: 'pengeluaran' },
  { nama: 'Hiburan', jenis: 'pengeluaran' },
  { nama: 'Gaji', jenis: 'pemasukan' },
  { nama: 'Bonus', jenis: 'pemasukan' },
  { nama: 'Lainnya', jenis: 'pemasukan' },
];

const pad = (n: number) => String(n).padStart(2, '0');

/** Tanggal lokal (YYYY-MM-DD). toISOString() memakai UTC, jadi di WIB sebelum jam 07.00 hasilnya kemarin. */
const tglLokal = (d: Date = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [FormsModule, Squirrel],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit, OnDestroy {
  private supabaseService = inject(SupabaseService);
  pwa = inject(PwaService);

  readonly nominalCepat = [10000, 25000, 50000, 100000];
  readonly dompetOpsi = ['Tunai', 'DANA', 'BCA', 'BRI', 'Mandiri', 'GoPay', 'OVO', 'ShopeePay'];
  readonly filterOpsi: { nilai: FilterJenis; label: string }[] = [
    { nilai: 'semua', label: 'Semua' },
    { nilai: 'pemasukan', label: 'Pemasukan' },
    { nilai: 'pengeluaran', label: 'Pengeluaran' },
  ];
  readonly kacangJatuh = [1, 2, 3, 4, 5, 6, 7];
  readonly perHalaman = 5;
  readonly bulanSekarang = tglLokal().slice(0, 7);
  readonly menuOpsi: { id: MenuAktif; label: string; ikon: string }[] = [
    { id: 'ringkasan', label: 'Ringkasan', ikon: '🏠' },
    { id: 'catat', label: 'Catat Transaksi', ikon: '➕' },
    { id: 'riwayat', label: 'Riwayat', ikon: '📜' },
    { id: 'kategori', label: 'Kategori', ikon: '🏷️' },
  ];

  // State data
  user = signal<User | null>(null);
  transaksiList = signal<Transaksi[]>([]);
  kategoriList = signal<Kategori[]>([]);
  loading = signal(true);
  submitting = signal(false);

  // State tampilan
  menuAktif = signal<MenuAktif>('ringkasan');
  menuSebelumnya = signal<MenuAktif>('ringkasan');
  sidebarOpen = signal(false);
  bulan = signal(tglLokal().slice(0, 7)); // 'YYYY-MM'
  filterJenis = signal<FilterJenis>('semua');
  cari = signal('');
  halaman = signal(1);
  konfirmasiHapus = signal<KonfirmasiHapus | null>(null);
  deleting = signal(false);
  resetMode = signal<'bulan' | 'semua' | null>(null);
  resetTeks = signal('');
  resetting = signal(false);
  editId = signal<string | null>(null);
  toast = signal<Toast | null>(null);
  cheer = signal(false);
  privasiSaldo = signal(
    typeof localStorage !== 'undefined' && localStorage.getItem('dompetku_privasi') === '1'
  );

  // State grafik interaktif
  donutTipe = signal<'donut' | 'pie'>('donut');
  selectedKatIdx = signal<number | null>(null);
  trenPeriode = signal<'mingguan' | 'bulanan'>('mingguan');
  trenTipe = signal<'bar' | 'line'>('bar');
  selectedTrenIdx = signal<number | null>(null);

  // State form transaksi
  jenis = signal<Jenis>('pengeluaran');
  nominal: number | null = null;
  kategoriId = '';
  dompet = 'Tunai';
  catatan = '';
  tanggal = tglLokal();

  // State kelola kategori
  kelolaKategori = signal(false);
  kategoriBaruNama = '';
  savingKategori = signal(false);
  editKategoriId = signal<string | null>(null);
  editKategoriNama = '';

  private toastTimer?: ReturnType<typeof setTimeout>;
  private cheerTimer?: ReturnType<typeof setTimeout>;

  // ---------- Perhitungan otomatis ----------
  private bulanList = computed(() =>
    this.transaksiList().filter((t) => t.tanggal_transaksi.startsWith(this.bulan()))
  );

  /** Saldo seluruh waktu */
  saldo = computed(
    () => this.jumlah(this.transaksiList(), 'pemasukan') - this.jumlah(this.transaksiList(), 'pengeluaran')
  );

  /** Saldo per dompet (seluruh waktu) */
  saldoDompet = computed<SaldoDompet[]>(() => {
    const peta = new Map<string, { saldo: number; count: number }>();
    for (const t of this.transaksiList()) {
      const nama = (t.dompet || 'Tunai').trim();
      const cur = peta.get(nama) ?? { saldo: 0, count: 0 };
      cur.saldo += (t.jenis === 'pemasukan' ? 1 : -1) * Number(t.nominal);
      cur.count += 1;
      peta.set(nama, cur);
    }
    return [...peta.entries()]
      .sort((a, b) => b[1].saldo - a[1].saldo)
      .map(([nama, v]) => ({
        nama,
        ikon: this.ikonDompet(nama),
        saldo: v.saldo,
        jumlahTx: v.count,
      }));
  });
  /** Ringkasan bulan yang dipilih */
  jumlahBulanIni = computed(() => this.bulanList().length);
  totalPemasukan = computed(() => this.jumlah(this.bulanList(), 'pemasukan'));
  totalPengeluaran = computed(() => this.jumlah(this.bulanList(), 'pengeluaran'));

  /** Berapa persen pemasukan bulan ini yang sudah terpakai */
  persenTerpakai = computed(() => {
    const masuk = this.totalPemasukan();
    const keluar = this.totalPengeluaran();
    if (masuk <= 0) return keluar > 0 ? 100 : 0;
    return Math.min(100, Math.round((keluar / masuk) * 100));
  });

  namaPengguna = computed(() => {
    const u = this.user();
    if (!u) return 'Teman';
    const meta = u.user_metadata?.['full_name'] || u.user_metadata?.['name'];
    if (typeof meta === 'string' && meta.trim()) return meta.trim();
    return u.email?.split('@')[0] || 'Teman';
  });

  mood = computed<SquirrelMood>(() => {
    if (this.cheer()) return 'cheer';
    if (this.loading() || this.transaksiList().length === 0) return 'sleep';
    if (this.saldo() < 0 || this.persenTerpakai() >= 100) return 'sad';
    if (this.persenTerpakai() >= 75) return 'worry';
    return 'happy';
  });

  pesanTupai = computed(() => {
    const p = this.persenTerpakai();
    const nama = this.namaPengguna().split(' ')[0];
    switch (this.mood()) {
      case 'cheer':
        return `Kres kres, ${nama}! Tercatat. Kacangmu aman di lumbung.`;
      case 'sleep':
        return `Zzz... hai ${nama}, belum ada yang dicatat. Bangunin aku dengan transaksi pertamamu!`;
      case 'sad':
        return `Duh ${nama}, kantong bolong. Pengeluaran sudah melebihi pemasukan.`;
      case 'worry':
        return `Hati-hati ${nama}, ${p}% pemasukan bulan ini sudah kepakai.`;
      default:
        return `Mantap ${nama}! Baru kepakai ${p}%. Lanjut kumpulin kacang ya.`;
    }
  });

  warnaProgres = computed(() => {
    const p = this.persenTerpakai();
    return p >= 100 ? '#F87171' : p >= 75 ? '#FDE047' : '#4ADE80';
  });

  namaBulan = computed(() => {
    const [y, m] = this.bulan().split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  });

  bisaMaju = computed(() => this.bulan() < this.bulanSekarang);

  kategoriForm = computed(() => this.kategoriList().filter((k) => k.jenis === this.jenis()));

  breakdown = computed<BarKategori[]>(() => {
    const peta = new Map<string, { total: number; count: number }>();
    for (const t of this.bulanList()) {
      if (t.jenis !== 'pengeluaran') continue;
      const nama = t.uang_kategori?.nama ?? 'Tanpa kategori';
      const cur = peta.get(nama) ?? { total: 0, count: 0 };
      cur.total += Number(t.nominal);
      cur.count += 1;
      peta.set(nama, cur);
    }

    const sorted = [...peta.entries()].sort((a, b) => b[1].total - a[1].total);
    const top = sorted.slice(0, 5);
    const sisa = sorted.slice(5);
    if (sisa.length > 0) {
      top.push([
        'Lainnya',
        {
          total: sisa.reduce((s, [, v]) => s + v.total, 0),
          count: sisa.reduce((s, [, v]) => s + v.count, 0),
        },
      ]);
    }

    const total = this.totalPengeluaran();
    if (total <= 0) return [];

    let angle = -Math.PI / 2;
    const cx = 100;
    const cy = 100;
    const r = 82;

    return top.map(([nama, val], i) => {
      const frac = val.total / total;
      const sweep = frac * Math.PI * 2;
      const isFullCircle = top.length === 1 || frac >= 0.9999;

      let path = '';
      if (!isFullCircle) {
        const x1 = cx + r * Math.cos(angle);
        const y1 = cy + r * Math.sin(angle);
        const end = angle + sweep;
        const x2 = cx + r * Math.cos(end);
        const y2 = cy + r * Math.sin(end);
        const largeArc = sweep > Math.PI ? 1 : 0;
        path = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      }
      angle += sweep;

      return {
        nama,
        total: val.total,
        jumlahTx: val.count,
        persen: Math.round(frac * 100),
        warna: WARNA_BAR[i % WARNA_BAR.length],
        path,
        isFullCircle,
      };
    });
  });

  selectedKategori = computed<BarKategori | null>(() => {
    const idx = this.selectedKatIdx();
    const list = this.breakdown();
    if (idx === null || idx < 0 || idx >= list.length) return null;
    return list[idx];
  });

  trenData = computed<TrenChartData>(() => {
    const mode = this.trenPeriode();
    const [y, m] = this.bulan().split('-').map(Number);
    const items: TitikTren[] = [];

    if (mode === 'mingguan') {
      const hariTerakhir = new Date(y, m, 0).getDate();
      const rentang = [
        [1, 7],
        [8, 14],
        [15, 21],
        [22, hariTerakhir],
      ];
      const namaBlnSingkat = new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'short' });

      rentang.forEach(([awal, akhir], idx) => {
        let masuk = 0;
        let keluar = 0;
        for (const t of this.bulanList()) {
          const tgl = Number(t.tanggal_transaksi.slice(8, 10));
          if (tgl >= awal && tgl <= akhir) {
            if (t.jenis === 'pemasukan') masuk += Number(t.nominal);
            else keluar += Number(t.nominal);
          }
        }
        items.push({
          label: `M${idx + 1}`,
          sublabel: `Minggu ${idx + 1} (${awal}-${akhir} ${namaBlnSingkat})`,
          pemasukan: masuk,
          pengeluaran: keluar,
          selisih: masuk - keluar,
        });
      });
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(y, m - 1 - i, 1);
        const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
        let masuk = 0;
        let keluar = 0;
        for (const t of this.transaksiList()) {
          if (t.tanggal_transaksi.startsWith(key)) {
            if (t.jenis === 'pemasukan') masuk += Number(t.nominal);
            else keluar += Number(t.nominal);
          }
        }
        items.push({
          label: d.toLocaleDateString('id-ID', { month: 'short' }),
          sublabel: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
          pemasukan: masuk,
          pengeluaran: keluar,
          selisih: masuk - keluar,
        });
      }
    }

    const rawMax = Math.max(1, ...items.map((x) => Math.max(x.pemasukan, x.pengeluaran)));
    const maxVal = rawMax <= 1 ? 100000 : rawMax * 1.15;

    const chartLeft = 46;
    const chartRight = 352;
    const chartTop = 16;
    const chartBottom = 152;
    const chartW = chartRight - chartLeft;
    const chartH = chartBottom - chartTop;

    const toY = (v: number) => chartBottom - (v / maxVal) * chartH;
    const step = items.length > 1 ? chartW / items.length : chartW;

    const pointsMasuk = items.map((item, idx) => ({
      x: chartLeft + idx * step + step / 2,
      y: toY(item.pemasukan),
    }));
    const pointsKeluar = items.map((item, idx) => ({
      x: chartLeft + idx * step + step / 2,
      y: toY(item.pengeluaran),
    }));

    const toPts = (pts: { x: number; y: number }[]) =>
      pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    const toArea = (pts: { x: number; y: number }[]) => {
      if (pts.length === 0) return '';
      const firstX = pts[0].x.toFixed(1);
      const lastX = pts[pts.length - 1].x.toFixed(1);
      return `${firstX},${chartBottom} ${toPts(pts)} ${lastX},${chartBottom}`;
    };

    const ticks = [0, 0.5, 1].map((f) => ({
      y: toY(maxVal * f),
      label: this.formatSingkat(maxVal * f),
    }));

    const totalM = items.reduce((s, x) => s + x.pemasukan, 0);
    const totalK = items.reduce((s, x) => s + x.pengeluaran, 0);
    const adaData = items.filter((x) => x.pemasukan > 0 || x.pengeluaran > 0);
    const selisihTerbaik =
      adaData.length > 0
        ? adaData.reduce((best, cur) => (cur.selisih > best.selisih ? cur : best), adaData[0])
        : null;

    return {
      items,
      maxVal,
      ticks,
      lineMasuk: toPts(pointsMasuk),
      lineKeluar: toPts(pointsKeluar),
      areaMasuk: toArea(pointsMasuk),
      areaKeluar: toArea(pointsKeluar),
      pointsMasuk,
      pointsKeluar,
      rataMasuk: items.length ? Math.round(totalM / items.length) : 0,
      rataKeluar: items.length ? Math.round(totalK / items.length) : 0,
      selisihTerbaik,
    };
  });

  selectedTren = computed<TitikTren | null>(() => {
    const idx = this.selectedTrenIdx();
    const items = this.trenData().items;
    if (idx === null || idx < 0 || idx >= items.length) return null;
    return items[idx];
  });

  trenAdaData = computed(() =>
    this.trenData().items.some((x) => x.pemasukan > 0 || x.pengeluaran > 0)
  );

  /** Semua transaksi bulan terpilih yang lolos filter jenis & kata kunci */
  riwayatFiltered = computed<Transaksi[]>(() => {
    const q = this.cari().trim().toLowerCase();
    const f = this.filterJenis();

    return this.bulanList().filter((t) => {
      if (f !== 'semua' && t.jenis !== f) return false;
      if (
        q &&
        !`${t.catatan ?? ''} ${t.dompet ?? ''} ${t.uang_kategori?.nama ?? ''}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  totalHalaman = computed(() => Math.max(1, Math.ceil(this.riwayatFiltered().length / this.perHalaman)));

  halamanAktif = computed(() => Math.min(this.halaman(), this.totalHalaman()));

  private riwayatPaginated = computed<Transaksi[]>(() => {
    const start = (this.halamanAktif() - 1) * this.perHalaman;
    return this.riwayatFiltered().slice(start, start + this.perHalaman);
  });

  /** Riwayat halaman aktif yang dikelompokkan per hari */
  grup = computed<GrupHari[]>(() => {
    const peta = new Map<string, GrupHari>();

    for (const t of this.riwayatPaginated()) {
      let g = peta.get(t.tanggal_transaksi);
      if (!g) {
        g = {
          tanggal: t.tanggal_transaksi,
          label: this.labelTanggal(t.tanggal_transaksi),
          net: 0,
          items: [],
        };
        peta.set(t.tanggal_transaksi, g);
      }
      g.items.push(t);
      g.net += (t.jenis === 'pemasukan' ? 1 : -1) * Number(t.nominal);
    }
    return [...peta.values()];
  });

  jumlahTampil = computed(() => this.riwayatFiltered().length);

  // ---------- Lifecycle ----------
  async ngOnInit() {
    this.user.set(await this.supabaseService.getUser());
    await Promise.all([this.loadKategori(), this.loadTransaksi()]);
    this.loading.set(false);
  }

  ngOnDestroy() {
    clearTimeout(this.toastTimer);
    clearTimeout(this.cheerTimer);
  }

  // ---------- Data ----------
  async loadKategori() {
    const { data, error } = await this.supabaseService.supabase
      .from('uang_kategori')
      .select('id, nama, jenis')
      .order('nama');

    if (error) {
      console.error('Gagal load kategori:', error.message);
      this.tampilToast('Gagal memuat kategori: ' + error.message, 'error');
      return;
    }

    const currentUser = this.user();
    const seedKey = currentUser ? `dompetku_kat_seeded_${currentUser.id}` : null;

    if (data && data.length === 0 && currentUser && seedKey && !localStorage.getItem(seedKey)) {
      const { data: seeded, error: seedError } = await this.supabaseService.supabase
        .from('uang_kategori')
        .insert(KATEGORI_DEFAULT.map((k) => ({ ...k, id_pengguna: currentUser.id })))
        .select('id, nama, jenis')
        .order('nama');

      if (!seedError && seeded) {
        localStorage.setItem(seedKey, '1');
        this.kategoriList.set(seeded as Kategori[]);
        return;
      }
    }

    if (data) {
      if (data.length > 0 && seedKey) localStorage.setItem(seedKey, '1');
      this.kategoriList.set(data as Kategori[]);
    }
  }

  async loadTransaksi() {
    const { data, error } = await this.supabaseService.supabase
      .from('uang_transaksi')
      .select('*, uang_kategori(nama)')
      .order('tanggal_transaksi', { ascending: false })
      .order('dibuat_pada', { ascending: false });

    if (error) {
      console.error('Gagal load transaksi:', error.message);
      this.tampilToast('Gagal memuat transaksi: ' + error.message, 'error');
      return;
    }
    if (data) this.transaksiList.set(data as Transaksi[]);
  }

  // ---------- Navigasi Menu ----------
  pilihMenu(m: MenuAktif) {
    if (m !== this.menuAktif()) {
      this.menuSebelumnya.set(this.menuAktif());
    }
    this.menuAktif.set(m);
    this.sidebarOpen.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  kembali() {
    const tujuan = this.menuSebelumnya();
    const target: MenuAktif = tujuan === this.menuAktif() ? 'ringkasan' : tujuan;
    this.menuSebelumnya.set('ringkasan');
    this.menuAktif.set(target);
    this.sidebarOpen.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Form Transaksi (Create & Update) ----------
  setJenis(j: Jenis) {
    this.jenis.set(j);
    this.kategoriId = ''; // kategori milik jenis lain tidak boleh ikut terpilih
  }

  tambahNominal(n: number) {
    this.nominal = (this.nominal ?? 0) + n;
  }

  mulaiEdit(item: Transaksi) {
    this.editId.set(item.id);
    this.konfirmasiHapus.set(null);
    this.jenis.set(item.jenis);
    this.nominal = Number(item.nominal);
    this.kategoriId = item.id_kategori ?? '';
    this.dompet = item.dompet || 'Tunai';
    this.catatan = item.catatan ?? '';
    this.tanggal = item.tanggal_transaksi;
    this.pilihMenu('catat');
  }

  batalEdit() {
    this.editId.set(null);
    this.resetForm();
    this.pilihMenu('riwayat');
  }

  async simpanTransaksi() {
    if (!this.nominal || this.nominal <= 0) return;

    const currentUser = this.user();
    if (!currentUser) return;

    const payload = {
      jenis: this.jenis(),
      nominal: this.nominal,
      id_kategori: this.kategoriId || null,
      dompet: this.dompet || 'Tunai',
      catatan: this.catatan.trim() || null,
      tanggal_transaksi: this.tanggal,
    };

    const idEdit = this.editId();
    this.submitting.set(true);

    const { error } = idEdit
      ? await this.supabaseService.supabase.from('uang_transaksi').update(payload).eq('id', idEdit)
      : await this.supabaseService.supabase
        .from('uang_transaksi')
        .insert({ ...payload, id_pengguna: currentUser.id });

    this.submitting.set(false);

    if (error) {
      this.tampilToast('Gagal menyimpan: ' + error.message, 'error');
      return;
    }

    // Pindah ke bulan transaksi supaya langsung terlihat di riwayat
    this.bulan.set(this.tanggal.slice(0, 7));
    this.editId.set(null);
    this.resetForm();
    await this.loadTransaksi();
    this.pilihMenu('riwayat');

    this.tampilToast(idEdit ? 'Transaksi diperbarui!' : 'Transaksi tersimpan!', 'ok');
    this.cheer.set(true);
    clearTimeout(this.cheerTimer);
    this.cheerTimer = setTimeout(() => this.cheer.set(false), 2200);
  }

  private resetForm() {
    this.nominal = null;
    this.catatan = '';
    this.kategoriId = '';
    this.dompet = 'Tunai';
    this.tanggal = tglLokal();
  }

  // ---------- Modal Konfirmasi Hapus (Transaksi & Kategori) ----------
  mintaHapus(item: Transaksi) {
    const tanda = item.jenis === 'pemasukan' ? '+' : '-';
    this.konfirmasiHapus.set({
      jenis: 'transaksi',
      id: item.id,
      judul: 'Hapus transaksi ini?',
      detail: `${item.catatan || 'Tanpa catatan'} (${tanda} ${this.formatRupiah(item.nominal)})`,
    });
  }

  mintaHapusKategori(kat: Kategori) {
    this.konfirmasiHapus.set({
      jenis: 'kategori',
      id: kat.id,
      judul: `Hapus kategori "${kat.nama}"?`,
      detail: 'Transaksi yang memakai kategori ini tidak ikut terhapus (jadi Tanpa kategori).',
    });
  }

  batalHapus() {
    if (this.deleting()) return;
    this.konfirmasiHapus.set(null);
  }

  async konfirmasiHapusYa() {
    const target = this.konfirmasiHapus();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    if (target.jenis === 'transaksi') {
      await this.hapusTransaksi(target.id);
    } else {
      await this.hapusKategori(target.id);
    }
    this.deleting.set(false);
    this.konfirmasiHapus.set(null);
  }

  async hapusTransaksi(id: string) {
    const { error } = await this.supabaseService.supabase.from('uang_transaksi').delete().eq('id', id);

    if (error) {
      this.tampilToast('Gagal menghapus: ' + error.message, 'error');
      return;
    }
    if (this.editId() === id) this.batalEdit();
    this.tampilToast('Transaksi dihapus.', 'ok');
    await this.loadTransaksi();
  }

  // ---------- Reset Riwayat (Bulan Ini / Semua Data) ----------
  bukaReset(mode: 'bulan' | 'semua') {
    this.resetTeks.set('');
    this.resetMode.set(mode);
  }

  batalReset() {
    if (this.resetting()) return;
    this.resetMode.set(null);
    this.resetTeks.set('');
  }

  async eksekusiReset() {
    const mode = this.resetMode();
    const currentUser = this.user();
    if (!mode || !currentUser || this.resetting()) return;
    if (this.resetTeks().trim().toUpperCase() !== 'RESET') return;

    this.resetting.set(true);
    let query = this.supabaseService.supabase
      .from('uang_transaksi')
      .delete()
      .eq('id_pengguna', currentUser.id);

    if (mode === 'bulan') {
      const [y, m] = this.bulan().split('-').map(Number);
      const awal = `${this.bulan()}-01`;
      const akhir = `${this.bulan()}-${pad(new Date(y, m, 0).getDate())}`;
      query = query.gte('tanggal_transaksi', awal).lte('tanggal_transaksi', akhir);
    }

    const { error } = await query;
    this.resetting.set(false);

    if (error) {
      this.tampilToast('Gagal mereset riwayat: ' + error.message, 'error');
      return;
    }

    this.resetMode.set(null);
    this.resetTeks.set('');
    this.editId.set(null);
    this.halaman.set(1);
    this.selectedKatIdx.set(null);
    this.selectedTrenIdx.set(null);
    await this.loadTransaksi();

    this.tampilToast(
      mode === 'bulan'
        ? `Riwayat ${this.namaBulan()} berhasil dihapus.`
        : 'Semua riwayat dihapus. Saldo kembali ke Rp 0.',
      'ok'
    );
  }

  // ---------- Kelola Kategori (Create, Update, Delete) ----------
  async tambahKategori() {
    const nama = this.kategoriBaruNama.trim();
    const currentUser = this.user();
    if (!nama || !currentUser) return;

    this.savingKategori.set(true);
    const { data, error } = await this.supabaseService.supabase
      .from('uang_kategori')
      .insert({
        id_pengguna: currentUser.id,
        nama,
        jenis: this.jenis(),
      })
      .select('id, nama, jenis')
      .single();
    this.savingKategori.set(false);

    if (error) {
      this.tampilToast('Gagal menambah kategori: ' + error.message, 'error');
      return;
    }

    this.kategoriBaruNama = '';
    await this.loadKategori();
    if (data) this.kategoriId = data.id;
    this.tampilToast(`Kategori "${nama}" ditambahkan.`, 'ok');
  }

  mulaiEditKategori(kat: Kategori) {
    this.editKategoriId.set(kat.id);
    this.editKategoriNama = kat.nama;
  }

  batalEditKategori() {
    this.editKategoriId.set(null);
    this.editKategoriNama = '';
  }

  async simpanEditKategori(id: string) {
    const nama = this.editKategoriNama.trim();
    if (!nama) return;

    this.savingKategori.set(true);
    const { error } = await this.supabaseService.supabase
      .from('uang_kategori')
      .update({ nama })
      .eq('id', id);
    this.savingKategori.set(false);

    if (error) {
      this.tampilToast('Gagal mengubah kategori: ' + error.message, 'error');
      return;
    }

    this.batalEditKategori();
    await Promise.all([this.loadKategori(), this.loadTransaksi()]);
    this.tampilToast('Kategori diperbarui.', 'ok');
  }

  async hapusKategori(id: string) {
    this.savingKategori.set(true);
    const { error } = await this.supabaseService.supabase.from('uang_kategori').delete().eq('id', id);
    this.savingKategori.set(false);

    if (error) {
      this.tampilToast('Gagal menghapus kategori: ' + error.message, 'error');
      return;
    }

    if (this.kategoriId === id) this.kategoriId = '';
    await Promise.all([this.loadKategori(), this.loadTransaksi()]);
    this.tampilToast('Kategori dihapus.', 'ok');
  }

  // ---------- Navigasi bulan, halaman & grafik ----------
  geserBulan(delta: number) {
    if (delta > 0 && !this.bisaMaju()) return;
    const [y, m] = this.bulan().split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    this.bulan.set(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    this.halaman.set(1);
    this.selectedKatIdx.set(null);
    this.selectedTrenIdx.set(null);
    this.konfirmasiHapus.set(null);
  }

  setBulan(nilai: string) {
    if (!nilai) return;
    const target = nilai > this.bulanSekarang ? this.bulanSekarang : nilai;
    this.bulan.set(target);
    this.halaman.set(1);
    this.selectedKatIdx.set(null);
    this.selectedTrenIdx.set(null);
    this.konfirmasiHapus.set(null);
  }

  pilihKategoriGrafik(idx: number) {
    this.selectedKatIdx.set(this.selectedKatIdx() === idx ? null : idx);
  }

  setTrenPeriode(p: 'mingguan' | 'bulanan') {
    this.trenPeriode.set(p);
    this.selectedTrenIdx.set(null);
  }

  pilihTren(idx: number) {
    this.selectedTrenIdx.set(this.selectedTrenIdx() === idx ? null : idx);
  }

  setFilterJenis(nilai: FilterJenis) {
    this.filterJenis.set(nilai);
    this.halaman.set(1);
  }

  setCari(nilai: string) {
    this.cari.set(nilai);
    this.halaman.set(1);
  }

  geserHalaman(delta: number) {
    const target = this.halamanAktif() + delta;
    if (target < 1 || target > this.totalHalaman()) return;
    this.halaman.set(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Ekspor ----------
  exportPdf() {
    const data = this.bulanList();
    if (data.length === 0) {
      this.tampilToast('Belum ada transaksi di bulan ini.', 'error');
      return;
    }

    const selisih = this.totalPemasukan() - this.totalPengeluaran();
    const blob = buatLaporanPdfBlob({
      judul: 'Dompetku - Laporan Transaksi',
      bulanLabel: this.namaBulan(),
      totalPemasukan: '+ ' + this.formatRupiah(this.totalPemasukan()),
      totalPengeluaran: '- ' + this.formatRupiah(this.totalPengeluaran()),
      saldoBulan: (selisih >= 0 ? '+ ' : '- ') + this.formatRupiah(Math.abs(selisih)),
      baris: data.map((t) => ({
        tanggal: t.tanggal_transaksi,
        jenis: t.jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
        kategori: t.uang_kategori?.nama ?? '-',
        dompet: t.dompet ?? '-',
        catatan: t.catatan ?? '-',
        nominal: (t.jenis === 'pemasukan' ? '+ ' : '- ') + this.formatRupiah(t.nominal),
        isMasuk: t.jenis === 'pemasukan',
      })),
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dompetku-${this.bulan()}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    this.tampilToast('PDF bulan ini sudah diunduh.', 'ok');
  }

  async installPwa() {
    const ok = await this.pwa.install();
    if (ok) {
      this.tampilToast('Dompetku berhasil di-install!', 'ok');
    }
  }

  async logout() {
    await this.supabaseService.supabase.auth.signOut();
  }

  togglePrivasi() {
    const next = !this.privasiSaldo();
    this.privasiSaldo.set(next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('dompetku_privasi', next ? '1' : '0');
    }
  }

  tampilUang(angka: number): string {
    return this.privasiSaldo() ? 'Rp ••••••' : this.formatRupiah(angka);
  }

  lihatDompet(nama: string) {
    this.setCari(nama);
    this.pilihMenu('riwayat');
  }

  private ikonDompet(nama: string): string {
    const n = nama.toLowerCase();
    if (n.includes('tunai') || n.includes('cash')) return '💵';
    if (n.includes('bca') || n.includes('bri') || n.includes('mandiri') || n.includes('bni')) return '🏦';
    if (n.includes('dana') || n.includes('gopay') || n.includes('ovo') || n.includes('shopee')) return '📱';
    return '👛';
  }

  // ---------- Helper ----------
  formatRupiah(angka: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(angka);
  }

  formatSingkat(angka: number): string {
    if (angka >= 1_000_000) {
      const jt = angka / 1_000_000;
      return `${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`;
    }
    if (angka >= 1_000) return `${Math.round(angka / 1_000)}rb`;
    return String(Math.round(angka));
  }

  abs(n: number): number {
    return Math.abs(n);
  }

  private jumlah(list: Transaksi[], jenis: Jenis): number {
    return list.filter((t) => t.jenis === jenis).reduce((sum, t) => sum + Number(t.nominal), 0);
  }

  private labelTanggal(tgl: string): string {
    if (tgl === tglLokal()) return 'Hari ini';
    if (tgl === tglLokal(new Date(Date.now() - 864e5))) return 'Kemarin';
    const [y, m, d] = tgl.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  private tampilToast(pesan: string, jenis: 'ok' | 'error') {
    this.toast.set({ pesan, jenis });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 3000);
  }
}

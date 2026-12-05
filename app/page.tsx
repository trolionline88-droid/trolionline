export default function Home() {
  return (
    <div style={{ fontFamily: 'sans-serif', background: '#f8fafc', color: '#0f172a', margin: 0 }}>
      {/* HEADER */}
      <header style={{ background: 'white', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, boxShadow: '0 1px 10px rgba(0,0,0,0.08)' }}>
        <div style={{ fontWeight: 800, fontSize: 22 }}>🛒 Troli<span style={{ color: '#2563eb' }}>Online</span><span style={{ fontSize: 12, color: '#64748b' }}>.com</span></div>
        <div style={{ display: 'flex', gap: 10 }}>
          <a href="#harga" style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid #e2e8f0', color: '#0f172a', textDecoration: 'none', fontWeight: 600 }}>Harga</a>
          <a href="#daftar" style={{ padding: '10px 18px', borderRadius: 10, background: '#2563eb', color: 'white', textDecoration: 'none', fontWeight: 700 }}>Coba Gratis</a>
        </div>
      </header>

      {/* HERO */}
      <main style={{ maxWidth: 1000, margin: '0 auto', padding: '40px 20px' }}>
        <div style={{ textAlign: 'center' }}>
          <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '8px 14px', borderRadius: 999, fontWeight: 700, fontSize: 13 }}>✨ GRATIS 14 HARI • TANPA KARTU KREDIT</span>
          <h1 style={{ fontSize: 44, lineHeight: 1.1, margin: '20px 0 12px' }}>Jualan Online Jadi<br />Gampang, Cepat, &amp; Laris.</h1>
          <p style={{ fontSize: 18, color: '#475569', maxWidth: 620, margin: '0 auto 24px' }}>Buat toko online profesional dalam 5 menit. Upload produk, terima pesanan WhatsApp, dan kelola stok — semua dari HP.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="#daftar" style={{ background: '#2563eb', color: 'white', padding: '14px 26px', borderRadius: 12, fontWeight: 800, textDecoration: 'none' }}>Buat Toko Gratis →</a>
            <a href="#fitur" style={{ background: 'white', border: '1px solid #e2e8f0', padding: '14px 26px', borderRadius: 12, fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>Lihat Fitur</a>
          </div>
          <p style={{ color: '#64748b', marginTop: 14, fontSize: 14 }}>⭐ 4.9/5 dari 2.300+ seller • Sudah dipakai di seluruh Indonesia</p>
        </div>

        {/* FITUR */}
        <div id="fitur" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginTop: 48 }}>
          {[
            ['⚡', 'Super Cepat', 'Toko langsung jadi, link langsung bisa dishare ke WhatsApp & IG.'],
            ['📦', 'Kelola Stok', 'Tambah produk, foto, harga, dan stok semudah update status.'],
            ['💬', 'Order via WhatsApp', 'Pembeli checkout langsung masuk ke WhatsApp kamu, tanpa ribet.'],
            ['💳', 'Terima Semua Pembayaran', 'Transfer bank, QRIS, e-wallet — tinggal aktifkan.'],
          ].map(([icon, title, desc]) => (
            <div key={title} style={{ background: 'white', padding: 22, borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
              <div style={{ fontSize: 30 }}>{icon}</div>
              <h3 style={{ margin: '12px 0 6px' }}>{title}</h3>
              <p style={{ color: '#475569', margin: 0, lineHeight: 1.5 }}>{desc}</p>
            </div>
          ))}
        </div>

        {/* HARGA */}
        <div id="harga" style={{ marginTop: 56, textAlign: 'center' }}>
          <h2 style={{ fontSize: 32 }}>Harga Jujur, Tanpa Biaya Tersembunyi</h2>
          <p style={{ color: '#475569' }}>Mulai gratis, upgrade kapan aja kalau udah laris.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginTop: 24, textAlign: 'left' }}>
            <div style={{ background: 'white', padding: 24, borderRadius: 18 }}>
              <b>STARTER</b><div style={{ fontSize: 34, fontWeight: 800, margin: '10px 0' }}>Gratis</div><p style={{ color: '#475569' }}>14 hari pertama</p><ul style={{ lineHeight: 1.8, color: '#334155' }}><li>10 Produk</li><li>Order via WhatsApp</li><li>Link toko sendiri</li></ul>
            </div>
            <div style={{ background: '#0f172a', color: 'white', padding: 24, borderRadius: 18, transform: 'scale(1.02)' }}>
              <b style={{ color: '#93c5fd' }}>⭐ PALING LARIS - PRO</b><div style={{ fontSize: 34, fontWeight: 800, margin: '10px 0' }}>Rp 49.900<span style={{ fontSize: 14, fontWeight: 400 }}>/bulan</span></div><p style={{ color: '#cbd5e1' }}>Untuk yang serius jualan</p><ul style={{ lineHeight: 1.8 }}><li>Produk Tanpa Batas</li><li>Domain .com Gratis*</li><li>Laporan Penjualan</li><li>Prioritas Support</li></ul><a href="#daftar" style={{ display: 'block', textAlign: 'center', background: '#2563eb', color: 'white', padding: 14, borderRadius: 12, fontWeight: 800, textDecoration: 'none', marginTop: 12 }}>Pilih PRO</a>
            </div>
            <div style={{ background: 'white', padding: 24, borderRadius: 18 }}>
              <b>BISNIS</b><div style={{ fontSize: 34, fontWeight: 800, margin: '10px 0' }}>Rp 99.000<span style={{ fontSize: 14, fontWeight: 400 }}>/bulan</span></div><p style={{ color: '#475569' }}>Untuk tim &amp; reseller</p><ul style={{ lineHeight: 1.8, color: '#334155' }}><li>Semua di PRO</li><li>3 Akun Admin</li><li>Multi Cabang</li></ul>
            </div>
          </div>
        </div>

        {/* DAFTAR */}
        <div id="daftar" style={{ marginTop: 56, background: '#2563eb', color: 'white', padding: 32, borderRadius: 20, textAlign: 'center' }}>
          <h2 style={{ fontSize: 30, margin: '0 0 10px' }}>Buat Toko Kamu Sekarang, Gratis!</h2>
          <p style={{ color: '#dbeafe' }}>Isi nama toko, langsung jadi. Nggak perlu install apa-apa.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 20 }}>
            <input placeholder="Nama toko kamu, contoh: bajuku.id" style={{ padding: 14, borderRadius: 12, border: 0, width: 280, maxWidth: '100%' }} />
            <button style={{ background: '#0f172a', color: 'white', padding: '14px 22px', borderRadius: 12, fontWeight: 800, border: 0 }}>Buat Toko →</button>
          </div>
          <p style={{ fontSize: 13, color: '#bfdbfe', marginTop: 14 }}>Gratis 14 hari • Bisa batalkan kapan saja • Tanpa kartu kredit</p>
        </div>

        <footer style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: '32px 0 10px' }}>© 2026 TroliOnline.com — Dibuat untuk seller Indonesia 🇮🇩</footer>
      </main>
    </div>
  );
}

'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/browser';

export default function DaftarPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    store: '', fullName: '', phone: '', email: '', password: '',
    personalAddress: '', businessName: '', businessType: '',
    businessAddress: '', bankName: '', bankAccountNumber: '', bankAccountName: ''
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function change(key: keyof typeof form, value: string) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const { data, error } = await createClient().auth.signUp({
        email: form.email.trim(),
        password: form.password,
        options: {
          data: {
            account_type: 'seller',
            store_name: form.store.trim(),
            full_name: form.fullName.trim(),
            phone: form.phone.trim(),
            personal_address: form.personalAddress.trim(),
            business_name: form.businessName.trim(),
            business_type: form.businessType.trim(),
            business_address: form.businessAddress.trim(),
            bank_name: form.bankName.trim(),
            bank_account_number: form.bankAccountNumber.trim(),
            bank_account_name: form.bankAccountName.trim()
          }
        }
      });
      if (error) {
        setError('Pendaftaran belum berhasil. Periksa kembali data dan coba lagi.');
        return;
      }
      if (data.session) {
        router.replace('/seller');
        router.refresh();
      } else {
        setMessage('Pendaftaran diterima. Periksa email untuk konfirmasi. Toko belum aktif sampai data diperiksa dan pembayaran keanggotaan diverifikasi.');
      }
    } catch {
      setError('Layanan pendaftaran belum siap. Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, placeholder: string, type = 'text') => (
    <label className="block text-sm font-bold">{label}
      <input required type={type} value={form[key]} onChange={e => change(key, e.target.value)}
        placeholder={placeholder} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal"
        autoComplete={key === 'password' ? 'new-password' : 'off'} />
    </label>
  );

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <section className="mx-auto max-w-2xl rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
        <Link href="/" className="text-2xl font-black">Troli<span className="text-blue-600">Online</span></Link>
        <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">PENDAFTARAN MITRA</p>
        <h1 className="mt-2 text-3xl font-black">Lengkapi data toko dan pemilik</h1>
        <p className="mt-2 text-sm text-slate-600">Data digunakan untuk pemeriksaan mitra dan pengaturan pembayaran toko. Pembeli tetap bisa berbelanja tanpa membuat akun.</p>
        <form onSubmit={submit} className="mt-7 space-y-6">
          <section className="space-y-3">
            <h2 className="font-extrabold">Data pemilik</h2>
            {field('fullName', 'Nama lengkap sesuai rekening', 'Nama lengkap')}
            {field('phone', 'Nomor WhatsApp aktif', '08xxxxxxxxxx', 'tel')}
            {field('email', 'Email untuk masuk dan konfirmasi', 'nama@email.com', 'email')}
            {field('personalAddress', 'Alamat tempat tinggal lengkap', 'Jalan, kelurahan, kecamatan, kota, provinsi, kode pos')}
            {field('password', 'Kata sandi (minimal 8 karakter)', 'Minimal 8 karakter', 'password')}
            <p className="text-xs text-slate-500">Nomor WhatsApp dipakai untuk komunikasi. Masuk akun saat ini menggunakan email dan kata sandi; login WhatsApp belum diaktifkan.</p>
          </section>
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-extrabold">Data usaha dan toko</h2>
            {field('businessName', 'Nama usaha', 'Nama usaha atau badan usaha')}
            {field('businessType', 'Jenis usaha', 'Contoh: pakaian, makanan, kerajinan')}
            {field('businessAddress', 'Alamat usaha', 'Alamat lengkap tempat usaha')}
            {field('store', 'Nama toko online', 'Contoh: Toko Maju')}
          </section>
          <section className="space-y-3 border-t pt-5">
            <h2 className="font-extrabold">Rekening penerimaan pembayaran toko</h2>
            {field('bankName', 'Nama bank', 'Contoh: BRI, BCA, Mandiri')}
            {field('bankAccountNumber', 'Nomor rekening', 'Nomor rekening')}
            {field('bankAccountName', 'Nama pemilik rekening', 'Nama sesuai rekening')}
          </section>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">
            {busy ? 'Mengirim pendaftaran...' : 'Kirim pendaftaran mitra'}
          </button>
        </form>
        <p className="mt-6 text-sm text-slate-600">Sudah punya akun? <Link className="font-bold text-blue-700" href="/masuk">Masuk</Link></p>
      </section>
    </main>
  );
}

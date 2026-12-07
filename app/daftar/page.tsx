'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createClient} from '../../lib/supabase/browser';
import MengantarAddressPicker,{type AddressRegion} from '../../components/mengantar-address-picker';
type RegistrationForm={store:string;fullName:string;phone:string;email:string;password:string;confirmPassword:string;personalAddress:string;businessName:string;businessType:string;businessAddress:string;bankName:string;bankAccountNumber:string;bankAccountName:string};
function toE164(value:string){const v=value.replace(/[\s()-]/g,'');if(v.startsWith('+'))return v;if(v.startsWith('0'))return '+62'+v.slice(1);if(v.startsWith('62'))return '+'+v;if(v.startsWith('8'))return '+62'+v;return v;}
export default function DaftarPage(){
 const router=useRouter();const [personalRegion,setPersonalRegion]=useState<AddressRegion|null>(null);const [businessRegion,setBusinessRegion]=useState<AddressRegion|null>(null);
 const [form,setForm]=useState<RegistrationForm>({store:'',fullName:'',phone:'',email:'',password:'',confirmPassword:'',personalAddress:'',businessName:'',businessType:'',businessAddress:'',bankName:'',bankAccountNumber:'',bankAccountName:''});
 const [showPassword,setShowPassword]=useState(false);const [showConfirm,setShowConfirm]=useState(false);const [busy,setBusy]=useState(false);const [awaitingOtp,setAwaitingOtp]=useState(false);const [pendingPhone,setPendingPhone]=useState('');const [otp,setOtp]=useState('');const [message,setMessage]=useState('');const [error,setError]=useState('');
 function change(key:keyof RegistrationForm,value:string){setForm(v=>({...v,[key]:value}));}
 function metadata(phone:string){return {account_type:'seller',store_name:form.store.trim(),full_name:form.fullName.trim(),phone,email:form.email.trim().toLowerCase(),personal_address:form.personalAddress.trim(),personal_province:personalRegion?.province||'',personal_city:personalRegion?.cityRaw||personalRegion?.city||'',personal_district:personalRegion?.district||'',personal_village:personalRegion?.village||'',personal_postal_code:personalRegion?.postalCode||'',personal_address_region_id:personalRegion?.id||'',personal_destination_code:personalRegion?.destinationCode||'',business_name:form.businessName.trim(),business_type:form.businessType.trim(),business_address:form.businessAddress.trim(),business_province:businessRegion?.province||'',business_city:businessRegion?.cityRaw||businessRegion?.city||'',business_district:businessRegion?.district||'',business_village:businessRegion?.village||'',business_postal_code:businessRegion?.postalCode||'',business_address_region_id:businessRegion?.id||'',business_destination_code:businessRegion?.destinationCode||'',bank_name:form.bankName.trim(),bank_account_number:form.bankAccountNumber.trim(),bank_account_name:form.bankAccountName.trim()};}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setMessage('');const phone=toE164(form.phone);
  if(!personalRegion||!businessRegion){setError(!personalRegion&&!businessRegion?'Pilih provinsi, kota/kabupaten, kecamatan, kelurahan/desa, dan kode pos untuk alamat pribadi serta alamat usaha.':!personalRegion?'Lengkapi pilihan wilayah alamat pribadi sampai kode pos.':'Lengkapi pilihan wilayah alamat usaha sampai kode pos.');setBusy(false);return;}
  if(!/^\+[1-9]\d{7,14}$/.test(phone)){setError('Masukkan nomor WhatsApp aktif dengan kode negara, misalnya +6281234567890.');setBusy(false);return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())){setError('Masukkan alamat email yang valid.');setBusy(false);return;}
  if(form.password.length<8){setError('Kata sandi minimal 8 karakter.');setBusy(false);return;}
  if(form.password!==form.confirmPassword){setError('Konfirmasi kata sandi belum sama. Periksa kembali.');setBusy(false);return;}
  try{
   const db=createClient();const {data,error}=await db.auth.signUp({phone,password:form.password,options:{channel:'whatsapp',data:metadata(phone)}});
   if(error){setError(/already|registered|exists/i.test(error.message)?'Email atau nomor WhatsApp sudah terdaftar. Gunakan akun yang ada atau hubungi bantuan.':'Pendaftaran belum berhasil. Pastikan layanan verifikasi WhatsApp aktif lalu periksa kembali data.');return;}
   if(data.session){
    const {data:updated,error:emailError}=await db.auth.updateUser({email:form.email.trim().toLowerCase()},{emailRedirectTo:window.location.origin+'/auth/callback?next=/seller'});
    if(emailError){setError('Nomor WhatsApp berhasil diverifikasi, tetapi email belum dapat ditautkan. Masuk dengan WhatsApp lalu perbarui email di Info Akun.');return;}
    if(updated.user.email===form.email.trim().toLowerCase()){router.replace('/seller');router.refresh();return;}
    setMessage('Nomor WhatsApp sudah aktif. Buka email untuk menyelesaikan konfirmasi alamat email. Setelah dikonfirmasi, kedua cara masuk dapat digunakan.');
   }else{setPendingPhone(phone);setAwaitingOtp(true);setMessage('Kode verifikasi WhatsApp telah dikirim. Verifikasi nomor terlebih dahulu, lalu kami akan menghubungkan email ke akun yang sama.');}
  }catch{setError('Layanan pendaftaran belum siap. Coba kembali.');}finally{setBusy(false);}
 }
 async function verify(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!/^\d{6}$/.test(otp)){setError('Masukkan kode verifikasi 6 angka.');return;}setBusy(true);setError('');
  try{
   const db=createClient();const {data,error}=await db.auth.verifyOtp({phone:pendingPhone,token:otp,type:'sms'});
   if(error||!data.session){setError('Kode tidak cocok atau sudah kedaluwarsa. Periksa WhatsApp dan coba lagi.');return;}
   const {data:updated,error:emailError}=await db.auth.updateUser({email:form.email.trim().toLowerCase()},{emailRedirectTo:window.location.origin+'/auth/callback?next=/seller'});
   if(emailError){setError('Nomor WhatsApp sudah terverifikasi, tetapi email belum dapat ditautkan. Masuk dengan WhatsApp lalu hubungi bantuan untuk menyelesaikan email.');return;}
   setAwaitingOtp(false);
   if(updated.user.email===form.email.trim().toLowerCase()){router.replace('/seller');router.refresh();return;}
   setMessage('Nomor WhatsApp sudah aktif. Buka email untuk mengonfirmasi alamat email. Setelah itu, kamu bisa masuk menggunakan email maupun WhatsApp dengan kata sandi yang sama.');
  }catch{setError('Verifikasi belum berhasil. Coba kembali.');}finally{setBusy(false);}
 }
 const field=(key:keyof RegistrationForm,label:string,placeholder:string,type='text')=><label className="block text-sm font-bold">{label}<input required type={type} value={form[key]} onChange={e=>change(key,e.target.value)} placeholder={placeholder} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal" autoComplete="off"/></label>;
 const passwordField=(key:'password'|'confirmPassword',label:string,shown:boolean,toggle:()=>void)=><label className="block text-sm font-bold">{label}<span className="relative mt-2 block"><input required minLength={8} type={shown?'text':'password'} value={form[key]} onChange={e=>change(key,e.target.value)} autoComplete="new-password" placeholder="Minimal 8 karakter" className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-16 font-normal"/><button type="button" onClick={toggle} aria-label={shown?'Sembunyikan kata sandi':'Lihat kata sandi'} className="absolute inset-y-0 right-0 px-4 text-slate-600">{shown?'🙈 Sembunyikan':'👁 Lihat'}</button></span></label>;
 return <main className="min-h-screen bg-slate-50 px-4 py-10"><section className="mx-auto max-w-2xl rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
 <Link href="/" className="text-2xl font-black">Troli<span className="text-blue-600">Online</span></Link><p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">PENDAFTARAN MITRA</p><h1 className="mt-2 text-3xl font-black">Lengkapi data toko dan pemilik</h1><p className="mt-2 text-sm text-slate-600">Email dan nomor WhatsApp wajib diisi. Keduanya akan terhubung ke satu akun dan dapat digunakan untuk masuk dengan kata sandi yang sama.</p><p className="mt-3 rounded-xl bg-orange-50 p-3 text-sm font-semibold leading-6 text-orange-900">Nikmati 30 hari pertama gratis. Verifikasi nomor WhatsApp dan konfirmasi email diperlukan untuk mengaktifkan kedua cara masuk.</p>
 {awaitingOtp?<form onSubmit={verify} className="mt-6 space-y-4 rounded-2xl border bg-green-50/50 p-5"><h2 className="font-extrabold">Verifikasi nomor WhatsApp</h2><p className="text-sm text-slate-600">Kode dikirim ke {pendingPhone}. Masukkan 6 angka yang diterima.</p><label className="block text-sm font-bold">Kode verifikasi<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} className="mt-2 w-full rounded-xl border px-4 py-3 text-center text-xl tracking-[0.4em]"/></label>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-green-700 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy?'Memeriksa kode...':'Verifikasi dan lanjutkan'}</button></form>
 :<form onSubmit={submit} className="mt-7 space-y-6">
 <section className="space-y-3"><h2 className="font-extrabold">Data pemilik</h2>{field('fullName','Nama lengkap sesuai rekening','Nama lengkap')}{field('email','Alamat email aktif','nama@email.com','email')}{field('phone','Nomor WhatsApp aktif','08xxxxxxxxxx','tel')}{passwordField('password','Kata sandi',showPassword,()=>setShowPassword(v=>!v))}{passwordField('confirmPassword','Ulangi kata sandi',showConfirm,()=>setShowConfirm(v=>!v))}</section>
 <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Alamat pribadi</h2>{field('personalAddress','Alamat jalan, nomor rumah, RT/RW, patokan','Contoh: Jl. Merdeka No. 10, RT 01/RW 02')}<MengantarAddressPicker required value={personalRegion} onChange={setPersonalRegion}/></section>
 <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Data usaha dan toko</h2>{field('businessName','Nama usaha','Nama usaha atau badan usaha')}{field('businessType','Jenis usaha','Contoh: pakaian, makanan, kerajinan')}{field('businessAddress','Alamat jalan, nomor, RT/RW, patokan','Alamat lengkap tempat usaha')}<MengantarAddressPicker required value={businessRegion} onChange={setBusinessRegion}/>{field('store','Nama toko online','Contoh: Toko Maju')}</section>
 <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Rekening penerimaan pembayaran toko</h2>{field('bankName','Nama bank','Contoh: BRI, BCA, Mandiri')}{field('bankAccountNumber','Nomor rekening','Nomor rekening')}{field('bankAccountName','Nama pemilik rekening','Nama sesuai rekening')}</section>
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy?'Mengirim pendaftaran...':'Daftar dan mulai gratis'}</button></form>}
 {message&&!awaitingOtp&&<div className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</div>}
 <p className="mt-6 text-sm text-slate-600">Sudah punya akun? <Link className="font-bold text-blue-700" href="/masuk">Masuk</Link></p></section></main>;
}

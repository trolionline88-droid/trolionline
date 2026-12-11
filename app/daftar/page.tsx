'use client';
import {FormEvent,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createClient} from '../../lib/supabase/browser';
import {assertPasswordNotBreached,PasswordCheckError} from '../../lib/security/password-check';
import {isReservedStoreSlug,normalizeStoreSlug} from '../../lib/domain-routing.mjs';
import MengantarAddressPicker,{type AddressRegion} from '../../components/mengantar-address-picker';

type RegistrationForm={store:string;fullName:string;phone:string;email:string;password:string;confirmPassword:string;personalAddress:string;businessName:string;businessType:string;bankName:string;bankAccountNumber:string;bankAccountName:string};
function toE164(value:string){const v=value.replace(/[\s()-]/g,'');if(v.startsWith('+'))return v;if(v.startsWith('0'))return '+62'+v.slice(1);if(v.startsWith('62'))return '+'+v;if(v.startsWith('8'))return '+62'+v;return v;}

export default function DaftarPage(){
 const router=useRouter();
 const [personalRegion,setPersonalRegion]=useState<AddressRegion|null>(null);
 const [form,setForm]=useState<RegistrationForm>({store:'',fullName:'',phone:'',email:'',password:'',confirmPassword:'',personalAddress:'',businessName:'',businessType:'',bankName:'',bankAccountNumber:'',bankAccountName:''});
 const [showPassword,setShowPassword]=useState(false);
 const [showConfirm,setShowConfirm]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');

 function change(key:keyof RegistrationForm,value:string){setForm(v=>({...v,[key]:value}));}
 function metadata(phone:string){
  return {
   account_type:'seller',
   store_name:form.store.trim(),
   full_name:form.fullName.trim(),
   phone,
   personal_address:form.personalAddress.trim(),
   personal_province:personalRegion?.province||'',
   personal_city:personalRegion?.cityRaw||personalRegion?.city||'',
   personal_district:personalRegion?.district||'',
   personal_village:personalRegion?.village||'',
   personal_postal_code:personalRegion?.postalCode||'',
   personal_address_region_id:personalRegion?.id||null,
   personal_destination_code:personalRegion?.destinationCode||'',
   business_name:form.businessName.trim(),
   business_type:form.businessType.trim(),
   bank_name:form.bankName.trim(),
   bank_account_number:form.bankAccountNumber.trim(),
   bank_account_name:form.bankAccountName.trim()
  };
 }

 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setMessage('');
  const phone=toE164(form.phone);
  if(isReservedStoreSlug(normalizeStoreSlug(form.store))){setError('Nama toko menghasilkan alamat subdomain yang dipakai sistem. Gunakan nama toko lain agar alamat toko dapat dibuka.');setBusy(false);return;}
  if(!personalRegion){setError('Lengkapi alamat pribadi sampai provinsi, kota/kabupaten, kecamatan, kelurahan/desa, dan kode pos.');setBusy(false);return;}
  if(!/^\+[1-9]\d{7,14}$/.test(phone)){setError('Masukkan nomor WhatsApp yang benar, misalnya 081234567890.');setBusy(false);return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())){setError('Masukkan alamat email yang valid.');setBusy(false);return;}
  if(form.password.length<8){setError('Kata sandi minimal 8 karakter.');setBusy(false);return;}
  if(form.password!==form.confirmPassword){setError('Konfirmasi kata sandi belum sama. Periksa kembali.');setBusy(false);return;}
  try{
   await assertPasswordNotBreached(form.password);
   const db=createClient();
   const {data,error}=await db.auth.signUp({
    email:form.email.trim().toLowerCase(),
    password:form.password,
    options:{
     emailRedirectTo:window.location.origin+'/auth/callback?next=/seller',
     data:metadata(phone)
    }
   });
   if(error){
    setError(/already|registered|exists/i.test(error.message)?'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.':'Pendaftaran belum berhasil. Periksa kembali data dan coba lagi.');
    return;
   }
   if(data.session){
    router.replace('/seller');router.refresh();return;
   }
   setMessage('Pendaftaran berhasil. Akun seller langsung diaktifkan dan masa gratis 30 hari sudah dimulai. Jika konfirmasi email diperlukan, buka tautan yang kami kirim ke email Anda sebelum masuk.');
  }catch(caught){
   setError(caught instanceof PasswordCheckError?caught.message:'Layanan pendaftaran belum siap. Coba kembali beberapa saat lagi.');
  }finally{setBusy(false);}
 }

 const field=(key:keyof RegistrationForm,label:string,placeholder:string,type='text')=><label className="block text-sm font-bold">{label}<input required type={type} value={form[key]} onChange={e=>change(key,e.target.value)} placeholder={placeholder} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal" autoComplete="off"/></label>;
 const passwordField=(key:'password'|'confirmPassword',label:string,shown:boolean,toggle:()=>void)=><label className="block text-sm font-bold">{label}<span className="relative mt-2 block"><input required minLength={8} type={shown?'text':'password'} value={form[key]} onChange={e=>change(key,e.target.value)} autoComplete="new-password" placeholder="Minimal 8 karakter" className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-16 font-normal"/><button type="button" onClick={toggle} aria-label={shown?'Sembunyikan kata sandi':'Lihat kata sandi'} className="absolute inset-y-0 right-0 px-4 text-slate-600">{shown?'🙈 Sembunyikan':'👁 Lihat'}</button></span></label>;

 return <main className="min-h-screen bg-slate-50 px-4 py-10"><section className="mx-auto max-w-2xl rounded-3xl border bg-white p-6 shadow-sm sm:p-8">
  <Link href="/" className="text-2xl font-black">Troli<span className="text-blue-600">Online</span></Link>
  <p className="mt-8 text-xs font-extrabold tracking-widest text-blue-600">PENDAFTARAN MITRA</p>
  <h1 className="mt-2 text-3xl font-black">Buat akun dan toko online</h1>
  <p className="mt-2 text-sm text-slate-600">Daftar menggunakan email. Nomor WhatsApp hanya digunakan sebagai kontak, jadi tidak perlu kode verifikasi WhatsApp.</p>
  <p className="mt-3 rounded-xl bg-orange-50 p-3 text-sm font-semibold leading-6 text-orange-900">Akun langsung aktif setelah pendaftaran. Gratis 30 hari sejak mendaftar, tanpa menunggu persetujuan Admin. Konfirmasi email mungkin diperlukan untuk masuk.</p>
  <form onSubmit={submit} className="mt-7 space-y-6">
   <section className="space-y-3"><h2 className="font-extrabold">Data pemilik</h2>{field('fullName','Nama lengkap sesuai rekening','Nama lengkap')}{field('email','Alamat email aktif','nama@email.com','email')}{field('phone','Nomor WhatsApp untuk kontak','08xxxxxxxxxx','tel')}{passwordField('password','Kata sandi',showPassword,()=>setShowPassword(v=>!v))}{passwordField('confirmPassword','Ulangi kata sandi',showConfirm,()=>setShowConfirm(v=>!v))}</section>
   <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Alamat pribadi</h2>{field('personalAddress','Alamat jalan, nomor rumah, RT/RW, patokan','Contoh: Jl. Merdeka No. 10, RT 01/RW 02')}<MengantarAddressPicker required value={personalRegion} onChange={setPersonalRegion}/></section>
   <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Data usaha dan toko</h2>{field('businessName','Nama usaha','Nama usaha atau badan usaha')}{field('businessType','Jenis usaha','Contoh: pakaian, makanan, kerajinan')}{field('store','Nama toko online','Contoh: Toko Maju')}</section>
   <section className="space-y-3 border-t pt-5"><h2 className="font-extrabold">Rekening penerimaan pembayaran toko</h2>{field('bankName','Nama bank','Contoh: BRI, BCA, Mandiri')}{field('bankAccountNumber','Nomor rekening','Nomor rekening')}{field('bankAccountName','Nama pemilik rekening','Nama sesuai rekening')}</section>
   {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   {message&&<p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
   <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-extrabold text-white disabled:opacity-60">{busy?'Mengirim pendaftaran...':'Daftar dan mulai gratis'}</button>
  </form>
  <p className="mt-6 text-sm text-slate-600">Sudah punya akun? <Link className="font-bold text-blue-700" href="/masuk">Masuk</Link></p>
 </section></main>;
}

'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/browser';
import MengantarAddressPicker, { type AddressRegion } from '../../../components/mengantar-address-picker';
import {findAddressPostalCodeMismatch} from '../../../lib/mengantar/address-validation';

type Warehouse = { id:string; name:string; code:string|null; address:string|null; province:string|null; city:string|null; district:string|null; village:string|null; postal_code:string|null; address_region_id:string|null; destination_code:string|null; origin_code:string|null; mengantar_address_id:string|null; phone:string|null; pic_name:string|null; is_active:boolean; shipping_expedition:string|null; shipping_notes:string|null; cutoff_time:string|null };
type Draft = { name:string; code:string; address:string; city:string; phone:string; pic_name:string; shipping_expedition:string; shipping_notes:string; cutoff_time:string };
const empty:Draft={name:'',code:'',address:'',city:'',phone:'',pic_name:'',shipping_expedition:'',shipping_notes:'',cutoff_time:''};

export default function WarehousesPage(){
  const [rows,setRows]=useState<Warehouse[]>([]);
  const [draft,setDraft]=useState<Draft>(empty);
  const [region,setRegion]=useState<AddressRegion|null>(null);
  const [editing,setEditing]=useState<string|null>(null);
  const [userId,setUserId]=useState('');
  const [expiresAt,setExpiresAt]=useState<string|null>(null);
  const [membershipStatus,setMembershipStatus]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [syncingWarehouse,setSyncingWarehouse]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');

  async function load(){
    const db=createClient();
    const {data:{user}}=await db.auth.getUser();
    if(!user)return;
    setUserId(user.id);
    const [{data:items},{data:profile}]=await Promise.all([
      db.from('warehouses').select('id,name,code,address,province,city,district,village,postal_code,address_region_id,destination_code,origin_code,mengantar_address_id,phone,pic_name,is_active,shipping_expedition,shipping_notes,cutoff_time').eq('owner_id',user.id).order('created_at',{ascending:true}),
      db.from('profiles').select('membership_status,membership_expires_at').eq('id',user.id).maybeSingle()
    ]);
    setRows((items||[]) as Warehouse[]);
    setExpiresAt(profile?.membership_expires_at||null);
    setMembershipStatus(profile?.membership_status||null);
  }
  useEffect(()=>{void load();},[]);

  function change(key:keyof Draft,value:string){setDraft(old=>({...old,[key]:value}));}
  function reset(){setDraft(empty);setRegion(null);setEditing(null);}
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!userId)return;
    if(!region){setError('Pilih wilayah gudang dari hasil pencarian agar provinsi, kota, kecamatan, kelurahan, dan kode pos tersimpan dengan benar.');return;}
    const conflictingPostal=findAddressPostalCodeMismatch(draft.address,region.postalCode);
    if(conflictingPostal){setError('Kode pos pada alamat jalan ('+conflictingPostal+') berbeda dengan kode pos wilayah yang dipilih ('+region.postalCode+'). Perbaiki alamat gudang sebelum menyimpan.');return;}
    if(!draft.address.trim()||!draft.phone.trim()||!draft.pic_name.trim()){setError('Lengkapi alamat jalan, nomor telepon, dan nama penanggung jawab gudang.');return;}
    if(draft.phone.replace(/\D/g,'').length<8){setError('Nomor telepon gudang minimal 8 angka.');return;}
    if(membershipStatus!=='active'||!expiresAt||new Date(expiresAt)<=new Date()){setError('Masa keanggotaan tidak aktif. Perpanjang terlebih dahulu untuk mengelola gudang.');return;}
    setBusy(true);setError('');setMessage('');
    const db=createClient();
    const payload={name:draft.name.trim(),code:draft.code.trim()||'GD-'+crypto.randomUUID().slice(0,6).toUpperCase(),address:draft.address.trim(),province:region?.province||'',city:region?.cityRaw||region?.city||'',district:region?.district||'',village:region?.village||'',postal_code:region?.postalCode||'',address_region_id:region?.id||null,destination_code:region?.destinationCode||null,origin_code:region?.originCode||null,phone:draft.phone.trim(),pic_name:draft.pic_name.trim(),shipping_expedition:draft.shipping_expedition.trim()||null,shipping_notes:draft.shipping_notes.trim()||null,cutoff_time:draft.cutoff_time||null};
    const result=editing
      ? await db.from('warehouses').update(payload).eq('id',editing).eq('owner_id',userId).select('id').single()
      : await db.from('warehouses').insert({...payload,owner_id:userId,kind:'gudang',is_active:true}).select('id').single();
    if(result.error){setBusy(false);setError(result.error.message.includes('maximum 5')?'Maksimal lima gudang untuk satu akun.':result.error.message.includes('active membership')?'Masa keanggotaan tidak aktif. Perpanjang untuk melanjutkan.':'Data gudang belum berhasil disimpan. Periksa kembali lalu coba lagi.');return;}
    let savedMessage=editing?'Perubahan gudang tersimpan.':'Gudang berhasil ditambahkan.';
    try{
      const syncResponse=await fetch('/api/admin/mengantar/address',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({warehouseId:result.data.id})});
      const syncData=await syncResponse.json();
      if(!syncResponse.ok||syncData.ok!==true||syncData.pickupAddressRegistered!==true||typeof syncData.pickupAddressId!=='string'||!syncData.pickupAddressId) savedMessage+=' Namun ID pickup Mengantar belum berhasil diterima dan disimpan: '+(syncData.error||'silakan coba lagi dari kartu gudang.');
      else savedMessage+=' Alamat pickup berhasil didaftarkan. ID pickup: '+syncData.pickupAddressId;
    }catch{
      savedMessage+=' Namun koneksi sinkronisasi pickup Mengantar gagal. Silakan coba lagi dari kartu gudang.';
    }
    setBusy(false);
    setMessage(savedMessage);
    reset();await load();
  }
  async function syncPickup(id:string){
    setSyncingWarehouse(id);setError('');setMessage('');
    try{
      const response=await fetch('/api/admin/mengantar/address',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({warehouseId:id})});
      const data=await response.json();
      if(!response.ok||data.ok!==true||data.pickupAddressRegistered!==true||typeof data.pickupAddressId!=='string'||!data.pickupAddressId)throw new Error(data.error||'ID pickup belum diterima atau tersimpan.');
      setMessage('Alamat pickup berhasil disinkronkan. ID Mengantar: '+data.pickupAddressId);
      await load();
    }catch(e){setError(e instanceof Error?e.message:'Sinkronisasi pickup gagal. Silakan coba kembali.');}
    finally{setSyncingWarehouse(null);}
  }
  async function setWarehouseActive(id:string,next:boolean){
    setError('');setMessage('');
    const activeCount=rows.filter(x=>x.is_active).length;
    if(!next){
      if(activeCount<=1){setError('Minimal satu gudang harus tetap aktif. Aktifkan gudang lain terlebih dahulu.');return;}
      if(!window.confirm('Nonaktifkan gudang ini? Data gudang dan riwayat pengiriman tetap disimpan.'))return;
      const db=createClient();
      const {data:assigned,error:lookupError}=await db.from('products').select('id').eq('owner_id',userId).eq('warehouse_id',id).eq('is_active',true).limit(1);
      if(lookupError){setError('Produk yang menggunakan gudang ini belum dapat diperiksa. Coba kembali.');return;}
      if(assigned?.length){setError('Gudang masih digunakan oleh produk aktif. Pindahkan produk tersebut ke gudang lain sebelum menonaktifkan gudang.');return;}
    }else{
      if(activeCount>=5){setError('Maksimal lima gudang aktif untuk satu akun.');return;}
      if(membershipStatus!=='active'||!expiresAt||new Date(expiresAt)<=new Date()){setError('Masa keanggotaan tidak aktif. Perpanjang terlebih dahulu untuk mengaktifkan gudang.');return;}
      if(!window.confirm('Aktifkan kembali gudang ini?'))return;
    }
    const {error}=await createClient().from('warehouses').update({is_active:next}).eq('id',id).eq('owner_id',userId);
    if(error){setError('Status gudang belum berhasil diperbarui. Coba kembali.');return;}
    setRows(old=>old.map(x=>x.id===id?{...x,is_active:next}:x));
    setMessage(next?'Gudang berhasil diaktifkan kembali.':'Gudang dinonaktifkan. Data dan riwayatnya tetap tersimpan.');
  }
  const active=membershipStatus==='active'&&!!expiresAt&&new Date(expiresAt)>new Date();
  const conflictingAddressPostal=findAddressPostalCodeMismatch(draft.address,region?.postalCode);
  return <main className="min-h-screen bg-slate-50">
    <header className="border-b bg-white"><div className="mx-auto max-w-5xl px-4 py-3"><Link href="/seller" className="font-bold text-[#14213d]">← Dashboard Mitra</Link></div></header>
    <div className="mx-auto max-w-5xl px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-widest text-[#e96d2d]">Pengelolaan stok</p>
      <h1 className="mt-1 text-2xl font-black text-[#14213d]">Gudang Saya</h1>
      <p className="mt-1 text-sm text-slate-600">Kelola maksimal lima gudang atau lokasi penyimpanan dalam satu akun.</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
        <div><p className="text-sm font-bold">{rows.length} dari 5 gudang digunakan</p><p className="text-xs text-slate-500">Bisa menambahkan {Math.max(0,5-rows.length)} gudang lagi</p></div>
        <div className="flex gap-1">{Array.from({length:5},(_,i)=><span key={i} className={'h-2 w-7 rounded-full '+(i<rows.length?'bg-[#f47732]':'bg-slate-200')}/>)}</div>
      </div>
      {error&&<p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message&&<p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-[.9fr_1.1fr]">
        <form onSubmit={save} className="rounded-xl border bg-white p-4">
          <h2 className="font-black text-[#14213d]">{editing?'Ubah data gudang':'Tambah gudang'}</h2>
          <div className="mt-3 space-y-3">
            <label className="block text-xs font-bold">Nama gudang<input required maxLength={100} value={draft.name} onChange={e=>change('name',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal" placeholder="Contoh: Gudang Utama"/></label>
            <label className="block text-xs font-bold">Kode gudang (otomatis jika dikosongkan)<input maxLength={30} value={draft.code} onChange={e=>change('code',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal" placeholder="GDU-01"/></label>
            <label className="block text-xs font-bold">Alamat<input required maxLength={300} value={draft.address} onChange={e=>change('address',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal" placeholder="Alamat gudang"/></label>
            <MengantarAddressPicker key={editing||'new'} value={region} onChange={setRegion} required />
            {conflictingAddressPostal&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-xs font-semibold text-amber-800">Kode pos di alamat jalan ({conflictingAddressPostal}) berbeda dengan kode pos wilayah terpilih ({region?.postalCode}). Perbaiki alamat sebelum menyimpan atau menyinkronkan pickup.</p>}
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-bold">Nomor telepon<input required type="tel" maxLength={20} value={draft.phone} onChange={e=>change('phone',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
              <label className="block text-xs font-bold">Penanggung jawab<input required maxLength={100} value={draft.pic_name} onChange={e=>change('pic_name',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
            </div>
            <label className="block text-xs font-bold">Ekspedisi yang biasa digunakan<input maxLength={250} value={draft.shipping_expedition} onChange={e=>change('shipping_expedition',e.target.value)} placeholder="Contoh: JNE, J&T, SiCepat" className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
            <label className="block text-xs font-bold">Jam cutoff pesanan<input type="time" value={draft.cutoff_time} onChange={e=>change('cutoff_time',e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/><span className="mt-1 block font-normal text-slate-500">Pesanan setelah jam ini dapat diproses pada hari kerja berikutnya.</span></label>
            <label className="block text-xs font-bold">Catatan gudang<textarea rows={3} maxLength={1000} value={draft.shipping_notes} onChange={e=>change('shipping_notes',e.target.value)} placeholder="Petunjuk pengambilan barang atau ketentuan pengiriman" className="mt-1 w-full rounded-lg border px-3 py-2 font-normal"/></label>
          </div>
          <button disabled={busy||(!editing&&rows.length>=5)||!active} className="mt-4 w-full rounded-lg bg-[#14213d] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">{busy?'Menyimpan...':editing?'Simpan perubahan':'Tambah gudang'}</button>
          {editing&&<button type="button" onClick={reset} className="mt-2 w-full rounded-lg border px-4 py-2 text-sm font-bold">Batal</button>}
          {!active&&<p className="mt-2 text-xs text-amber-700">Masa keanggotaan perlu aktif untuk menambah atau mengubah gudang.</p>}
        </form>
        <section className="space-y-3">
          {rows.length?rows.map(item=><article key={item.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#14213d]">{item.name}</h3><p className="text-xs text-slate-500">{item.code||'Tanpa kode'} · {[item.province,item.city,item.district,item.village,item.postal_code].filter(Boolean).join(', ')||'Wilayah belum diisi'}</p></div><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">{item.is_active?'Aktif':'Nonaktif'}</span></div>
            {item.address&&<p className="mt-2 text-xs text-slate-600">{item.address}</p>}
            <p className="mt-1 text-xs text-slate-500">{item.pic_name||'PIC belum diisi'} {item.phone?'· '+item.phone:''}</p>
            {item.shipping_expedition&&<p className="mt-2 text-xs text-slate-600">Ekspedisi: {item.shipping_expedition}</p>}{item.cutoff_time&&<p className="text-xs text-slate-600">Jam cutoff: {item.cutoff_time.slice(0,5)}</p>}{item.shipping_notes&&<p className="mt-1 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Catatan: {item.shipping_notes}</p>}
            <div className="mt-3 flex gap-2"><button onClick={()=>{setEditing(item.id);setDraft({name:item.name,code:item.code||'',address:item.address||'',city:item.city||'',phone:item.phone||'',pic_name:item.pic_name||'',shipping_expedition:item.shipping_expedition||'',shipping_notes:item.shipping_notes||'',cutoff_time:item.cutoff_time?.slice(0,5)||''});setRegion({id:item.address_region_id||'',province:item.province||'',city:item.city||'',cityRaw:item.city||'',district:item.district||'',village:item.village||'',postalCode:item.postal_code||'',destinationCode:item.destination_code||'',originCode:item.origin_code||'',label:[item.province,item.city,item.district,item.village,item.postal_code].filter(Boolean).join(', ')});}} className="rounded-lg border px-3 py-1.5 text-xs font-bold">Ubah</button><button disabled={!item.is_active||syncingWarehouse===item.id} onClick={()=>void syncPickup(item.id)} className="rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-700 disabled:opacity-40">{syncingWarehouse===item.id?'Menyinkronkan...':item.mengantar_address_id?'Sinkronkan ulang pickup':'Sinkronkan pickup Mengantar'}</button><button onClick={()=>void setWarehouseActive(item.id,!item.is_active)} className={item.is_active?'rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700':'rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700'}>{item.is_active?'Nonaktifkan':'Aktifkan'}</button></div>
          </article>):<div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">Belum ada gudang. Tambahkan lokasi penyimpanan pertamamu.</div>}
        </section>
      </div>
    </div>
  </main>;
}

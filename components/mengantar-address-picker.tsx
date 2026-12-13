'use client';

import { useEffect, useRef, useState } from 'react';

export type AddressRegion = {
  id: string;
  province: string;
  city: string;
  cityRaw: string;
  district: string;
  village: string;
  postalCode: string;
  destinationCode: string;
  originCode: string;
  label: string;
  regionCode?: string;
  closedSi?: boolean;
  unsupportedSi?: boolean;
};

type RegionOption = { code: string; name: string; region_type: string };
type Props = { value: AddressRegion | null; onChange: (value: AddressRegion | null) => void; required?: boolean; className?: string };
const norm=(v:string)=>v.trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
const sameRegionName=(a:string,b:string)=>{const clean=(v:string)=>norm(v).replace(/^(kota|kabupaten|kab\.?|kabupaten administrasi)\s+/,'');return clean(a)===clean(b);};
async function loadRegions(level:number,parentCode?:string):Promise<RegionOption[]>{
  const params=new URLSearchParams({level:String(level)});
  if(parentCode)params.set('parentCode',parentCode);
  const url='/api/alamat/regions?'+params.toString();
  let lastError:Error|null=null;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)});
      const payload=await response.json().catch(()=>({error:'Respons data wilayah tidak dapat dibaca.'}));
      if(!response.ok){
        const message=typeof payload?.error==='string'?payload.error:'Daftar wilayah belum dapat dimuat.';
        if(response.status>=500&&attempt===0){lastError=new Error(message);await new Promise(resolve=>setTimeout(resolve,350));continue;}
        throw new Error(message);
      }
      if(!Array.isArray(payload.data)||payload.data.length===0)throw new Error(level===1?'Daftar provinsi belum tersedia. Periksa koneksi data wilayah lalu coba muat ulang.':'Pilihan wilayah untuk tingkat ini belum tersedia.');
      return payload.data;
    }catch(error){
      lastError=error instanceof Error?error:new Error('Koneksi data wilayah terputus.');
      if(attempt===0){await new Promise(resolve=>setTimeout(resolve,350));continue;}
    }
  }
  throw lastError||new Error('Daftar wilayah belum dapat dimuat.');
}
export default function MengantarAddressPicker({value,onChange,required=false,className=''}:Props){
 const [province,setProvince]=useState(value?.province||'');
 const [city,setCity]=useState(value?.city||'');
 const [district,setDistrict]=useState(value?.district||'');
 const [village,setVillage]=useState(value?.village||'');
 const [postal,setPostal]=useState(value?.postalCode||'');
 const [provinces,setProvinces]=useState<RegionOption[]>([]);
 const [cities,setCities]=useState<RegionOption[]>([]);
 const [districts,setDistricts]=useState<RegionOption[]>([]);
 const [villages,setVillages]=useState<RegionOption[]>([]);
 const [resolvedRows,setResolvedRows]=useState<AddressRegion[]>(value?[value]:[]);
 const [postals,setPostals]=useState<string[]>(value?.postalCode?[value.postalCode]:[]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [provinceLoading,setProvinceLoading]=useState(true);
 const provincesLoaded=useRef(false);
 const field='mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal text-slate-900 disabled:bg-slate-100 disabled:text-slate-500';

 useEffect(()=>{
  if(!value&&provincesLoaded.current)return;
  if(provincesLoaded.current&&!value?.id)return;
  let cancelled=false;
  async function init(){
   try{
    setLoading(true);
    const p=await loadRegions(1);
    if(cancelled)return;
    provincesLoaded.current=true;
    setProvinces(p);
    setError('');
    setProvinceLoading(false);
    if(!value)return;
    setLoading(true);
    const selectedProvince=p.find(x=>sameRegionName(x.name,value.province));
    if(!selectedProvince)return;
    const c=await loadRegions(2,selectedProvince.code);
    if(cancelled)return;
    setCities(c);
    const selectedCity=c.find(x=>sameRegionName(x.name,value.city));
    if(!selectedCity)return;
    const d=await loadRegions(3,selectedCity.code);
    if(cancelled)return;
    setDistricts(d);
    const selectedDistrict=d.find(x=>sameRegionName(x.name,value.district));
    if(!selectedDistrict)return;
    const v=await loadRegions(4,selectedDistrict.code);
    if(cancelled)return;
    setVillages(v);
    setProvince(selectedProvince.name);setCity(selectedCity.name);setDistrict(selectedDistrict.name);setVillage(value.village);setPostal(value.postalCode);
    setResolvedRows([value]);setPostals(value.postalCode?[value.postalCode]:[]);
   }catch(e){if(!cancelled){setError(e instanceof Error?e.message:'Daftar wilayah gagal dimuat.');}}
   finally{if(!cancelled){setLoading(false);setProvinceLoading(false);}}
  }
  void init();
  return()=>{cancelled=true;};
 },[value?.id]);

 async function chooseProvince(nextCode:string){
  const selected=provinces.find(x=>x.code===nextCode);
  setProvince(selected?.name||'');setCity('');setDistrict('');setVillage('');setPostal('');
  setCities([]);setDistricts([]);setVillages([]);setResolvedRows([]);setPostals([]);onChange(null);setError('');
  if(!selected)return;
  setLoading(true);try{setCities(await loadRegions(2,selected.code));}catch(e){setError(e instanceof Error?e.message:'Daftar kabupaten/kota gagal dimuat.');}finally{setLoading(false);}
 }
 async function chooseCity(nextCode:string){
  const selected=cities.find(x=>x.code===nextCode);
  setCity(selected?.name||'');setDistrict('');setVillage('');setPostal('');
  setDistricts([]);setVillages([]);setResolvedRows([]);setPostals([]);onChange(null);setError('');
  if(!selected)return;
  setLoading(true);try{setDistricts(await loadRegions(3,selected.code));}catch(e){setError(e instanceof Error?e.message:'Daftar kecamatan gagal dimuat.');}finally{setLoading(false);}
 }
 async function chooseDistrict(nextCode:string){
  const selected=districts.find(x=>x.code===nextCode);
  setDistrict(selected?.name||'');setVillage('');setPostal('');
  setVillages([]);setResolvedRows([]);setPostals([]);onChange(null);setError('');
  if(!selected)return;
  setLoading(true);try{setVillages(await loadRegions(4,selected.code));}catch(e){setError(e instanceof Error?e.message:'Daftar kelurahan/desa gagal dimuat.');}finally{setLoading(false);}
 }
 async function chooseVillage(nextCode:string){
  const selected=villages.find(x=>x.code===nextCode);
  setVillage(selected?.name||'');setPostal('');setResolvedRows([]);setPostals([]);onChange(null);setError('');
  if(!selected)return;
  setLoading(true);
  try{
   const response=await fetch('/api/alamat/resolve?code='+encodeURIComponent(selected.code),{cache:'no-store'});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.error||'Kode tujuan pengiriman belum dapat diperiksa.');
   const matches=Array.isArray(payload.data)?payload.data as AddressRegion[]:[];
   const codes=Array.from(new Set(matches.map(x=>x.postalCode).filter(Boolean))).sort();
   const referencePostal=typeof payload.postalCode==='string'&&/^\d{5}$/.test(payload.postalCode)?payload.postalCode:'';
   const fallback:AddressRegion={id:'',province,city,cityRaw:city,district,village:selected.name,postalCode:referencePostal,destinationCode:'',originCode:'',label:[province,city,district,selected.name,referencePostal].filter(Boolean).join(', '),regionCode:selected.code};
   if(!matches.length){
    // Postal code is filled from the independent Indonesia-wide reference
    // dataset even when the selected village is absent from Mengantar's catalog.
    // Keep courier identifiers empty so shipping cannot be falsely verified.
    setResolvedRows([fallback]);setPostals(referencePostal?[referencePostal]:[]);setPostal(referencePostal);
    onChange(fallback);
    setError(payload.providerError||'Kode pos terisi dari data referensi wilayah. Tujuan ini belum cocok dengan katalog Mengantar sehingga ongkir otomatis belum dapat dihitung.');
    return;
   }
   setResolvedRows(matches);setPostals(codes);
   if(matches.length===1){
    const exact=matches[0];
    setPostal(exact.postalCode||'');
    onChange(exact);
   }else if(codes.length===1){
    setPostal(codes[0]);
    const exact=matches.find(x=>x.postalCode===codes[0]);
    if(exact)onChange(exact);
    else onChange(null);
   }else{
    setPostal('');
    onChange(null);
    setError('Ada beberapa tujuan Mengantar untuk kelurahan ini. Pilih kode pos yang sesuai agar ongkir tidak salah.');
   }
  }catch(e){
   const fallback:AddressRegion={id:'',province,city,cityRaw:city,district,village:selected.name,postalCode:'',destinationCode:'',originCode:'',label:[province,city,district,selected.name].join(', '),regionCode:selected.code};
   // Provider outages must not erase the administrative address selection.
   // Shipping remains fail-closed because destinationCode/originCode are empty.
   setResolvedRows([fallback]);setPostals([]);setPostal('');onChange(fallback);
   const reason=e instanceof Error&&e.message?e.message:'Layanan tujuan Mengantar belum dapat diperiksa.';
   setError(reason+' Alamat wilayah tetap dipilih. Masukkan kode pos manual; ongkir otomatis menunggu verifikasi tujuan Mengantar.');
  }finally{setLoading(false);}
 }
 async function choosePostal(next:string){
  setPostal(next);
  const selected=resolvedRows.find(x=>x.postalCode===next);
  if(selected){onChange(selected);return;}
  const base=resolvedRows[0];
  if(base&&base.id===''&&/^\d{5}$/.test(next)&&base.regionCode){
   setLoading(true);
   try{
    const response=await fetch('/api/alamat/resolve?code='+encodeURIComponent(base.regionCode)+'&postalCode='+encodeURIComponent(next),{cache:'no-store',signal:AbortSignal.timeout(10000)});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||'Pencocokan kode pos Mengantar gagal.');
    const matches=Array.isArray(payload.data)?payload.data as AddressRegion[]:[];
    const match=matches.find(x=>x.postalCode===next);
    if(match){
     setResolvedRows(matches);setPostals(Array.from(new Set(matches.map(x=>x.postalCode).filter(Boolean))).sort());
     onChange(match);setError('Kode pos berhasil dicocokkan dengan tujuan Mengantar. Ongkir otomatis dapat dihitung.');
    }else{
     onChange({...base,postalCode:next});
     setError('Kode pos tersimpan, tetapi belum ditemukan kecocokan tepat pada katalog Mengantar. Ongkir otomatis belum tersedia untuk tujuan ini.');
    }
   }catch(e){
    onChange({...base,postalCode:next});
    setError((e instanceof Error?e.message:'Tujuan Mengantar belum dapat dicocokkan')+' Alamat tetap tersimpan, tetapi ongkir otomatis menunggu verifikasi.');
   }finally{setLoading(false);}
   return;
  }
  onChange(base?{...base,postalCode:next}:null);
 }
 return <div className={className+' space-y-3'}>
  <p className="text-sm font-bold text-slate-800">Alamat wilayah</p>
  <label className="block text-sm font-semibold text-slate-700">Provinsi
   <select required={required} disabled={provinceLoading||loading} value={provinces.find(x=>x.name===province)?.code||''} onChange={e=>void chooseProvince(e.target.value)} className={field}><option value="">{provinceLoading?'Memuat provinsi...':'Pilih provinsi'}</option>{provinces.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kota/Kabupaten
   <select required={required} disabled={!province||loading||!cities.length} value={cities.find(x=>x.name===city)?.code||''} onChange={e=>void chooseCity(e.target.value)} className={field}><option value="">Pilih kota/kabupaten</option>{cities.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kecamatan
   <select required={required} disabled={!city||loading||!districts.length} value={districts.find(x=>x.name===district)?.code||''} onChange={e=>void chooseDistrict(e.target.value)} className={field}><option value="">Pilih kecamatan</option>{districts.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kelurahan/Desa
   <select required={required} disabled={!district||loading||!villages.length} value={villages.find(x=>sameRegionName(x.name,village))?.code||''} onChange={e=>void chooseVillage(e.target.value)} className={field}><option value="">Pilih kelurahan/desa</option>{villages.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kode Pos
   {postals.length===1 ? <input required={required} readOnly value={postals[0]} aria-label="Kode pos terisi otomatis" className={field+' bg-slate-50 font-bold'}/> : postals.length>1 ? <select required={required} disabled={!village||loading} value={postal} onChange={e=>choosePostal(e.target.value)} className={field}><option value="">Pilih kode pos</option>{postals.map(x=><option key={x} value={x}>{x}</option>)}</select> : <input required={required} disabled={!village||loading} inputMode="numeric" pattern="[0-9]{5}" title="Kode pos harus terdiri dari 5 angka." maxLength={5} value={postal} onChange={e=>{const next=e.target.value.replace(/\D/g,'').slice(0,5);void choosePostal(next);}} placeholder="Masukkan 5 digit kode pos" className={field}/>}
   {postals.length===1&&<span className="mt-1 block text-xs font-normal text-emerald-700">Kode pos terisi otomatis dari data tujuan pengiriman.</span>}
  </label>
  {loading&&<p role="status" className="text-xs text-slate-500">Memuat pilihan wilayah dan mencocokkan tujuan pengiriman...</p>}
  {error&&<button type="button" disabled={loading||provinceLoading} onClick={()=>{setError('');if(!provinces.length){setProvinceLoading(true);void loadRegions(1).then(setProvinces).catch(e=>setError(e instanceof Error?e.message:'Daftar provinsi gagal dimuat.')).finally(()=>setProvinceLoading(false));return;}if(province&&!cities.length){const selected=provinces.find(x=>x.name===province);if(selected)void chooseProvince(selected.code);return;}if(city&&!districts.length){const selected=cities.find(x=>x.name===city);if(selected)void chooseCity(selected.code);return;}if(district&&!villages.length){const selected=districts.find(x=>x.name===district);if(selected)void chooseDistrict(selected.code);return;}if(village){const selected=villages.find(x=>sameRegionName(x.name,village));if(selected)void chooseVillage(selected.code);}}} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 disabled:opacity-50">Coba muat ulang pilihan wilayah</button>}
  {error&&<p role="alert" className="text-xs text-red-600">{error}</p>}
  {value&&<p className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">Wilayah penerima berhasil dipilih. {/^[a-f0-9]{24}$/i.test(value.id||'')?'Tujuan pengiriman cocok dengan Mengantar.':'Ongkir otomatis belum tersedia karena ID tujuan Mengantar belum ditemukan.'}</p>}
  <p className="text-xs text-slate-500">Daftar wilayah mengikuti kode administrasi Kemendagri. Nama kawasan, jalan, atau patokan seperti Aroepala tetap ditulis pada kolom detail alamat.</p>
 </div>;
}

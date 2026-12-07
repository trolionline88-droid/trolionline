'use client';

import { useEffect, useState } from 'react';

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
  closedSi?: boolean;
  unsupportedSi?: boolean;
};

type Props = { value: AddressRegion | null; onChange: (value: AddressRegion | null) => void; required?: boolean; className?: string };
const PROVINCES = [
  'Aceh','Sumatera Utara','Sumatera Barat','Riau','Kepulauan Riau','Jambi','Sumatera Selatan','Kepulauan Bangka Belitung','Bengkulu','Lampung',
  'DKI Jakarta','Jawa Barat','Jawa Tengah','DI Yogyakarta','Jawa Timur','Banten','Bali','Nusa Tenggara Barat','Nusa Tenggara Timur',
  'Kalimantan Barat','Kalimantan Tengah','Kalimantan Selatan','Kalimantan Timur','Kalimantan Utara',
  'Sulawesi Utara','Sulawesi Tengah','Sulawesi Selatan','Sulawesi Tenggara','Gorontalo','Sulawesi Barat',
  'Maluku','Maluku Utara','Papua','Papua Barat','Papua Selatan','Papua Tengah','Papua Pegunungan','Papua Barat Daya'
];
const norm=(v:string)=>v.trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ');
const unique=(values:string[])=>Array.from(new Set(values.filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id'));
async function search(keyword:string):Promise<AddressRegion[]>{
  if(keyword.trim().length<3)return [];
  const response=await fetch('/api/alamat/search?keyword='+encodeURIComponent(keyword),{cache:'no-store'});
  const payload=await response.json();
  if(!response.ok)throw new Error(payload.error||'Data wilayah belum dapat dimuat.');
  return Array.isArray(payload.data)?payload.data:[];
}
export default function MengantarAddressPicker({value,onChange,required=false,className=''}:Props){
 const [province,setProvince]=useState(value?.province||'');
 const [city,setCity]=useState(value?.city||'');
 const [district,setDistrict]=useState(value?.district||'');
 const [village,setVillage]=useState(value?.village||'');
 const [postal,setPostal]=useState(value?.postalCode||'');
 const [rows,setRows]=useState<AddressRegion[]>([]);
 const [cities,setCities]=useState<string[]>([]);
 const [districts,setDistricts]=useState<string[]>([]);
 const [villages,setVillages]=useState<string[]>([]);
 const [postals,setPostals]=useState<string[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const field='mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-normal text-slate-900 disabled:bg-slate-100 disabled:text-slate-500';
 useEffect(()=>{if(!value){setProvince('');setCity('');setDistrict('');setVillage('');setPostal('');setRows([]);setCities([]);setDistricts([]);setVillages([]);setPostals([]);return;}setProvince(PROVINCES.find(x=>norm(x)===norm(value.province))||value.province);setCity(value.city);setDistrict(value.district);setVillage(value.village);setPostal(value.postalCode);setRows([value]);setCities(value.city?[value.city]:[]);setDistricts(value.district?[value.district]:[]);setVillages(value.village?[value.village]:[]);setPostals(value.postalCode?[value.postalCode]:[]);},[value?.id]);
 async function chooseProvince(next:string){
  setProvince(next);setCity('');setDistrict('');setVillage('');setPostal('');setRows([]);setCities([]);setDistricts([]);setVillages([]);setPostals([]);onChange(null);setError('');
  if(!next)return;
  setLoading(true);try{const found=await search(next);const matches=found.filter(x=>norm(x.province)===norm(next));setRows(matches);setCities(unique(matches.map(x=>x.city)));if(!matches.length)setError('Wilayah provinsi belum ditemukan oleh Mengantar.');}catch(e){setError(e instanceof Error?e.message:'Pencarian wilayah gagal.');}finally{setLoading(false);}
 }
 async function chooseCity(next:string){
  setCity(next);setDistrict('');setVillage('');setPostal('');setDistricts([]);setVillages([]);setPostals([]);onChange(null);setError('');
  if(!next)return;
  setLoading(true);try{const found=await search(next);const merged=[...rows,...found];const matches=merged.filter(x=>norm(x.province)===norm(province)&&norm(x.city)===norm(next));setRows(merged);setDistricts(unique(matches.map(x=>x.district)));if(!matches.length)setError('Daftar kecamatan belum tersedia. Coba pilih ulang kota.');}catch(e){setError(e instanceof Error?e.message:'Pencarian kecamatan gagal.');}finally{setLoading(false);}
 }
 async function chooseDistrict(next:string){
  setDistrict(next);setVillage('');setPostal('');setVillages([]);setPostals([]);onChange(null);setError('');
  if(!next)return;
  setLoading(true);try{const found=await search(next);const merged=[...rows,...found];const matches=merged.filter(x=>norm(x.province)===norm(province)&&norm(x.city)===norm(city)&&norm(x.district)===norm(next));setRows(merged);setVillages(unique(matches.map(x=>x.village)));if(!matches.length)setError('Daftar kelurahan/desa belum tersedia. Coba pilih ulang kecamatan.');}catch(e){setError(e instanceof Error?e.message:'Pencarian kelurahan gagal.');}finally{setLoading(false);}
 }
 async function chooseVillage(next:string){
  setVillage(next);setPostal('');setPostals([]);onChange(null);setError('');
  if(!next)return;
  setLoading(true);try{const found=await search(next);const merged=[...rows,...found];const matches=merged.filter(x=>norm(x.province)===norm(province)&&norm(x.city)===norm(city)&&norm(x.district)===norm(district)&&norm(x.village)===norm(next));setRows(merged);const codes=unique(matches.map(x=>x.postalCode));setPostals(codes);if(codes.length===1){setPostal(codes[0]);const selected=matches.find(x=>x.postalCode===codes[0]);if(selected)onChange(selected);}else if(!codes.length)setError('Kode pos belum tersedia untuk wilayah ini di Mengantar.');}catch(e){setError(e instanceof Error?e.message:'Pencarian kode pos gagal.');}finally{setLoading(false);}
 }
 function choosePostal(next:string){setPostal(next);const selected=rows.find(x=>norm(x.province)===norm(province)&&norm(x.city)===norm(city)&&norm(x.district)===norm(district)&&norm(x.village)===norm(village)&&x.postalCode===next);onChange(selected||null);}
 return <div className={className+' space-y-3'}>
  <p className="text-sm font-bold text-slate-800">Alamat wilayah</p>
  <label className="block text-sm font-semibold text-slate-700">Provinsi
   <select required={required} value={province} onChange={e=>void chooseProvince(e.target.value)} className={field}><option value="">Pilih provinsi</option>{PROVINCES.map(x=><option key={x} value={x}>{x}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kota/Kabupaten
   <select required={required} disabled={!province||loading||!cities.length} value={city} onChange={e=>void chooseCity(e.target.value)} className={field}><option value="">Pilih kota/kabupaten</option>{cities.map(x=><option key={x} value={x}>{x}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kecamatan
   <select required={required} disabled={!city||loading||!districts.length} value={district} onChange={e=>void chooseDistrict(e.target.value)} className={field}><option value="">Pilih kecamatan</option>{districts.map(x=><option key={x} value={x}>{x}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kelurahan/Desa
   <select required={required} disabled={!district||loading||!villages.length} value={village} onChange={e=>void chooseVillage(e.target.value)} className={field}><option value="">Pilih kelurahan/desa</option>{villages.map(x=><option key={x} value={x}>{x}</option>)}</select>
  </label>
  <label className="block text-sm font-semibold text-slate-700">Kode Pos
   <select required={required} disabled={!village||loading||!postals.length} value={postal} onChange={e=>choosePostal(e.target.value)} className={field}><option value="">Pilih kode pos</option>{postals.map(x=><option key={x} value={x}>{x}</option>)}</select>
  </label>
  {loading&&<p role="status" className="text-xs text-slate-500">Memuat pilihan wilayah dari Mengantar...</p>}
  {error&&<p role="alert" className="text-xs text-red-600">{error}</p>}
  {value&&<p className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">Wilayah terpilih dan kode tujuan pengiriman tersimpan.</p>}
 </div>;
}

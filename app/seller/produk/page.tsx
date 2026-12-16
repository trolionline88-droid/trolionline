'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/browser';
import { isValidResellerTiers } from '../../../lib/commerce/reseller-tiers';
import { getOwnedProductStoragePath } from '../../../lib/storefront/product-storage';
import { getProductPublishError } from '../../../lib/storefront/product-publishing';

type Product = {
  id: string;
  marketplace_links?: {name:string;url:string;active:boolean}[] | null;
  reseller_price?: number | null;
  reseller_min_qty?: number | null;
  reseller_tiers?: {min_qty:number;price:number}[] | null;
  show_reseller_price?: boolean | null;
  type: string;
  allow_cod?: boolean | null;
  modal_price: number | null;
  sold_count: number;
  name: string;
  description?: string | null;
  category?: string | null;
  price: number;
  stock: number;
  is_active: boolean;
  sku: string | null;
  image_urls: string[] | null;
  weight_gram: number | null;
  volume_p: string | null;
  warehouse_id: string | null;
  digital_link?: string | null;
  digital_file_type?: string | null;
};
type Warehouse = { id: string; name: string; is_active: boolean };
type SellerCategory = { id: string; name: string };
type ProductVariantDraft = { id?: string; name: string; sku: string; price: string; stock: string; is_active: boolean };

const money = (n: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(n || 0);

const validPhoto = (file: File) =>
  file.size <= 5 * 1024 * 1024 &&
  ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);

export default function ProductsPage() {
  const [rows, setRows] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [categories, setCategories] = useState<SellerCategory[]>([]);
  const [weightGram, setWeightGram] = useState('');
  const [volume, setVolume] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [variantStocks, setVariantStocks] = useState<Record<string, number>>({});
  const [productVariants, setProductVariants] = useState<ProductVariantDraft[]>([]);
  const [originalVariantIds, setOriginalVariantIds] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [productType, setProductType] = useState('fisik');
  const [allowCod, setAllowCod] = useState(false);
  const [modalPrice, setModalPrice] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [resellerTiers, setResellerTiers] = useState<{min_qty:string;price:string}[]>([]);
  const [showResellerPrice, setShowResellerPrice] = useState(false);
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [digitalLink, setDigitalLink] = useState('');
  const [marketplaceLinks, setMarketplaceLinks] = useState<{name:string;url:string;active:boolean}[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { data: categoryRows } = await db.from('seller_categories').select('id,name').eq('owner_id', user.id).order('name');
    setCategories((categoryRows || []) as SellerCategory[]);
    const { data: warehouseRows, error: warehouseError } = await db.from('warehouses')
      .select('id,name,is_active')
      .eq('owner_id', user.id)
      .eq('is_active', true)
      .order('name');
    if (warehouseError) setError('Daftar gudang belum dapat dimuat.');
    else setWarehouses((warehouseRows || []) as Warehouse[]);
    const { data, error } = await db.from('products')
      .select('id,type,allow_cod,modal_price,reseller_price,reseller_min_qty,reseller_tiers,show_reseller_price,sold_count,name,description,category,price,stock,is_active,sku,image_urls,weight_gram,volume_p,warehouse_id,digital_link,digital_file_type,marketplace_links')
      .eq('owner_id', user.id)
      .is('source_dropship_product_id', null)
      .order('created_at', { ascending: false });
    if (error) setError('Produk belum dapat dimuat.');
    else setRows((data || []) as Product[]);
    const productIds = (data || []).map(row => row.id);
    if (productIds.length) {
      const { data: variantRows } = await db.from('product_variants').select('product_id,stock,is_active').in('product_id', productIds);
      const totals: Record<string, number> = {};
      for (const variant of variantRows || []) if (variant.is_active) totals[variant.product_id] = (totals[variant.product_id] || 0) + Number(variant.stock || 0);
      setVariantStocks(totals);
    } else setVariantStocks({});
  }

  useEffect(() => { void load(); }, []);

  async function startEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
    setProductVariants([]);
    const db = createClient();
    const { data: variantRows, error: variantError } = await db.from('product_variants')
      .select('id,name,sku,price,stock,is_active')
      .eq('product_id', product.id)
      .order('created_at');
    if (variantError) {
      setError('Variasi produk belum dapat dimuat. Coba buka kembali formulir edit.');
      return;
    }
    setOriginalVariantIds((variantRows || []).map(v => v.id));
    setProductVariants((variantRows || []).map(v => ({
      id: v.id, name: v.name, sku: v.sku || '', price: String(v.price ?? 0),
      stock: String(v.stock ?? 0), is_active: v.is_active !== false,
    })));
    setName(product.name);
    setProductType(product.type || 'fisik');
    setAllowCod(Boolean(product.allow_cod));
    setModalPrice(String(product.modal_price ?? ''));
    setDescription(product.description || '');
    setCategory(product.category || '');
    setPrice(String(product.price));
    setResellerTiers(Array.isArray(product.reseller_tiers)&&product.reseller_tiers.length?product.reseller_tiers.map(t=>({min_qty:String(t.min_qty),price:String(t.price)})):product.reseller_price? [{min_qty:String(product.reseller_min_qty??3),price:String(product.reseller_price)}]:[]);
    setShowResellerPrice(Boolean(product.show_reseller_price));
    setStock(String(product.stock ?? 0));
    setWeightGram(String(product.weight_gram ?? ''));
    setVolume(product.volume_p || '');
    setWarehouseId(product.warehouse_id || '');
    setDigitalLink(product.digital_link || '');
    setMarketplaceLinks(Array.isArray(product.marketplace_links) ? product.marketplace_links : []);
    setPhotos([]);
    setRemovedPhotos([]);
    setError('');
    setNotice('');
    
  }

  function resetForm() {
    setEditing(null);
    setFormOpen(false);
    setProductVariants([]);
    setOriginalVariantIds([]);
    setName('');
    setProductType('fisik');
    setAllowCod(false);
    setModalPrice('');
    setDescription('');
    setCategory('');
    setPrice('');
    setResellerTiers([]);
    setShowResellerPrice(false);
    setStock('');
    setWeightGram('');
    setVolume('');
    setWarehouseId('');
    setDigitalLink('');
    setMarketplaceLinks([]);
    setPhotos([]);
    setRemovedPhotos([]);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const parsedPrice = Number(price);
    const parsedResellerTiers = resellerTiers.map(t=>({min_qty:Number(t.min_qty),price:Number(t.price)})).sort((a,b)=>a.min_qty-b.min_qty);
    const parsedModalPrice = modalPrice.trim() ? Number(modalPrice) : 0;
    const parsedStock = Number(stock);
    const parsedVariants = productType === 'fisik' ? productVariants.map(v => ({
      ...v, name: v.name.trim(), sku: v.sku.trim().toUpperCase(),
      parsedPrice: Number(v.price), parsedStock: Number(v.stock),
    })) : [];
    const variantSkus = parsedVariants.map(v => v.sku).filter(Boolean);
    const variantNames = parsedVariants.map(v => v.name.toLocaleLowerCase('id-ID'));
    if (parsedVariants.length > 100 || new Set(variantNames).size !== variantNames.length || parsedVariants.some(v =>
      !v.name || v.name.length > 80 || !Number.isSafeInteger(v.parsedPrice) || v.parsedPrice < 0 ||
      !Number.isSafeInteger(v.parsedStock) || v.parsedStock < 0 || v.parsedStock > 10000000
    ) || new Set(variantSkus).size !== variantSkus.length) {
      setError('Periksa nama, SKU, harga, dan stok setiap variasi. SKU tidak boleh duplikat.');
      return;
    }
    if (!name.trim() || name.trim().length > 120 ||
        !Number.isSafeInteger(parsedPrice) || parsedPrice < 1 ||
        (productType==='fisik' && !isValidResellerTiers(parsedResellerTiers,parsedPrice)) ||
        !Number.isSafeInteger(parsedModalPrice) || parsedModalPrice < 0 ||
        (productType === 'fisik' && (!Number.isSafeInteger(parsedStock) || parsedStock < 0 || !Number.isSafeInteger(Number(weightGram)) || Number(weightGram) < 1 || !warehouseId)) ||
        (productType === 'digital' && !/^https?:\/\//i.test(digitalLink.trim()))) {
      setError('Nama, harga, atau stok belum valid.');
      return;
    }
    if (photos.some(file => !validPhoto(file))) {
      setError('Setiap foto harus JPG, PNG, atau WEBP maksimal 5 MB.');
      return;
    }
    const retainedPhotoCount = (editing?.image_urls || []).filter(url => !removedPhotos.includes(url)).length;
    if (retainedPhotoCount + photos.length > 5) {
      setError('Maksimal 5 foto untuk setiap produk. Hapus atau ganti foto lama terlebih dahulu.');
      return;
    }

    const db = createClient();
    setBusy(true);
    setError('');
    setNotice('');
    const { data: { user } } = await db.auth.getUser();
    if (!user) {
      setError('Silakan masuk kembali.');
      setBusy(false);
      return;
    }

    const cleanedMarketplaceLinks = marketplaceLinks.map(x=>({name:x.name.trim(),url:x.url.trim(),active:x.active})).filter(x=>x.name||x.url);
    if(cleanedMarketplaceLinks.length>10||cleanedMarketplaceLinks.some(x=>!x.name||x.name.length>40||!/^https:\/\//i.test(x.url)||x.url.length>500)){setError('Tautan marketplace harus memiliki nama dan alamat HTTPS yang benar. Maksimal 10 tautan.');setBusy(false);return;}

    let imageUrls = (editing?.image_urls || []).filter(url => !removedPhotos.includes(url));
    const uploadedPaths: string[] = [];
    for (const photo of photos) {
      const path = user.id + '/' + crypto.randomUUID() + '-' + photo.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const { error: uploadError } = await db.storage.from('products').upload(path, photo, { contentType: photo.type, upsert: false });
      if (uploadError) {
        if (uploadedPaths.length) await db.storage.from('products').remove(uploadedPaths);
        setError('Salah satu foto produk belum berhasil diunggah.');
        setBusy(false);
        return;
      }
      uploadedPaths.push(path);
      const { data: publicData } = db.storage.from('products').getPublicUrl(path);
      imageUrls = [...imageUrls, publicData.publicUrl];
    }

    const values = {
      type: productType,
      allow_cod: productType === 'fisik' && allowCod,
      marketplace_links: cleanedMarketplaceLinks,
      reseller_tiers: productType === 'fisik' ? parsedResellerTiers : null,
      reseller_price: productType === 'fisik' && parsedResellerTiers.length ? parsedResellerTiers[0].price : null,
      reseller_min_qty: productType === 'fisik' && parsedResellerTiers.length ? parsedResellerTiers[0].min_qty : null,
      show_reseller_price: productType === 'fisik' && parsedResellerTiers.length > 0 && showResellerPrice,
      modal_price: parsedModalPrice,
      name: name.trim(),
      description: description.trim() || null,
      category: category.trim() || null,
      price: parsedPrice,
      stock: productType === 'fisik' ? parsedStock : 0,
      image_urls: imageUrls,
      weight_gram: productType === 'fisik' ? Number(weightGram) : null,
      volume_p: productType === 'fisik' ? (volume.trim() || null) : null,
      volume_l: null,
      volume_t: null,
      warehouse_id: productType === 'fisik' ? warehouseId : null,
      digital_link: productType === 'digital' ? digitalLink.trim() : null,
      digital_file_type: productType === 'digital' ? 'link' : null,
    };

    let savedProductId = editing?.id || '';
    const result = editing
      ? await db.from('products').update(values).eq('id', editing.id).eq('owner_id', user.id)
      : await db.from('products').insert({
          ...values,
          owner_id: user.id,
          sku: 'TL-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
          is_active: false,
        }).select('id').single();

    if (result.error) {
      if (uploadedPaths.length) await db.storage.from('products').remove(uploadedPaths);
      setError(result.error.code === '23503'
        ? 'Gudang pengiriman harus merupakan gudang milik toko Anda. Pilih gudang yang sesuai lalu coba lagi.'
        : 'Produk belum tersimpan. Periksa kembali data dan izin toko.');
      setBusy(false);
      return;
    }
    if (!editing) savedProductId = result.data?.id || '';
    if (!savedProductId) {
      if (uploadedPaths.length) await db.storage.from('products').remove(uploadedPaths);
      setError('ID produk belum berhasil diperoleh. Silakan coba kembali.');
      setBusy(false);
      return;
    }

    const existingVariantIds = new Set(originalVariantIds);
    const newVariants = parsedVariants.filter(v => !v.id);
    if (newVariants.length) {
      const { data: insertedVariants, error: insertVariantError } = await db.from('product_variants')
        .insert(newVariants.map(v => ({
          product_id: savedProductId, name: v.name, sku: v.sku || null,
          price: v.parsedPrice, stock: v.parsedStock, is_active: v.is_active,
        })))
        .select('id,name,sku,price,stock,is_active');
      if (insertVariantError) {
        if (!editing) await db.from('products').delete().eq('id', savedProductId).eq('owner_id', user.id);
        if (uploadedPaths.length) await db.storage.from('products').remove(uploadedPaths);
        setError(insertVariantError.code === '23505'
          ? 'SKU variasi sudah digunakan. Periksa kembali SKU setiap variasi.'
          : 'Produk belum disimpan karena variasinya gagal dibuat. Periksa izin dan data variasi.');
        setBusy(false);
        return;
      }
      const insertedByName = new Map((insertedVariants || []).map(v => [v.name + '|' + (v.sku || ''), v]));
      setProductVariants(current => current.map(v => {
        if (v.id) return v;
        const saved = insertedByName.get(v.name.trim() + '|' + (v.sku.trim().toUpperCase() || ''));
        return saved ? { ...v, id: saved.id } : v;
      }));
    }

    for (const variant of parsedVariants.filter(v => v.id)) {
      const { error: updateVariantError } = await db.from('product_variants')
        .update({ name: variant.name, sku: variant.sku || null, price: variant.parsedPrice,
          stock: variant.parsedStock, is_active: variant.is_active, updated_at: new Date().toISOString() })
        .eq('id', variant.id!)
        .eq('product_id', savedProductId);
      if (updateVariantError) {
        setError(updateVariantError.message.includes('stock is reserved')
          ? 'Produk tersimpan, tetapi stok variasi tidak dapat diubah karena masih ada pesanan yang menahan stok.'
          : 'Produk tersimpan, tetapi sebagian variasi gagal diperbarui. Periksa kembali variasi lalu simpan ulang.');
        setBusy(false);
        return;
      }
    }

    const retainedVariantIds = new Set(parsedVariants.flatMap(v => v.id ? [v.id] : []));
    const removedVariantIds = Array.from(existingVariantIds).filter(id => !retainedVariantIds.has(id));
    if (removedVariantIds.length) {
      const { error: deactivateError } = await db.from('product_variants')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('product_id', savedProductId)
        .in('id', removedVariantIds);
      if (deactivateError) {
        setError('Produk tersimpan, tetapi variasi yang dihapus belum berhasil dinonaktifkan.');
        setBusy(false);
        return;
      }
    }

    if (removedPhotos.length) {
      const paths = removedPhotos.flatMap(url => {
        const path = getOwnedProductStoragePath(url, user.id);
        return path ? [path] : [];
      });
      if (paths.length) await db.storage.from('products').remove(paths);
    }
    setNotice(editing ? 'Perubahan produk berhasil disimpan.' : 'Produk disimpan sebagai draf.');
    resetForm();
    await load();
    setBusy(false);
  }

  async function remove(product: Product) {
    if (!window.confirm('Hapus produk "' + product.name + '" dari katalog? Produk yang sudah tercatat dalam transaksi atau komisi tidak dapat dihapus.')) return;
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) {
      setError('Silakan masuk kembali.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const { error: deleteError } = await db.from('products')
      .delete()
      .eq('id', product.id)
      .eq('owner_id', user.id);
    if (deleteError) {
      setError(deleteError.code === '23503'
        ? 'Produk sudah terkait transaksi atau komisi. Sembunyikan produk agar tidak dijual lagi.'
        : 'Produk belum dapat dihapus. Coba kembali.');
      setBusy(false);
      return;
    }
    const imagePaths = (product.image_urls || []).flatMap(url => {
      const path = getOwnedProductStoragePath(url, user.id);
      return path ? [path] : [];
    });
    if (imagePaths.length) await db.storage.from('products').remove(imagePaths);
    setNotice('Produk berhasil dihapus dari katalog.');
    await load();
    setBusy(false);
  }

  async function toggle(product: Product) {
    const db = createClient();
    setError('');
    setNotice('');
    const { data: { user } } = await db.auth.getUser();
    if (!user) {
      setError('Silakan masuk kembali.');
      return;
    }
    const nextActive = !product.is_active;
    if (nextActive) {
      const publishError = getProductPublishError(
        product,
        warehouses.filter(warehouse => warehouse.is_active).map(warehouse => warehouse.id),
      );
      if (publishError) {
        setError(publishError);
        return;
      }
    }
    const { error } = await db.from('products')
      .update({ is_active: nextActive, published_at: nextActive ? new Date().toISOString() : null })
      .eq('id', product.id)
      .eq('owner_id', user.id);
    if (error) setError('Status produk belum berhasil diubah.');
    else {
      setNotice(nextActive ? 'Produk berhasil ditampilkan.' : 'Produk disembunyikan dari toko.');
      await load();
    }
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl justify-between px-5 py-4">
          <Link href="/seller" className="font-black">← Dashboard Mitra</Link>
          <Link href="/" className="text-sm text-slate-500">TroliOnline</Link>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8">
        <p className="text-xs font-extrabold tracking-widest text-blue-600">KATALOG TOKO</p>
        <h1 className="mt-2 text-3xl font-black">Kelola Produk</h1>
        <p className="mt-2 text-slate-600">Atur informasi, foto, harga, stok, variasi, dan tampilan produk di tokomu.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3"><div className="inline-flex rounded-xl border bg-white p-1"><button type="button" onClick={()=>setProductType('fisik')} className={'rounded-lg px-4 py-2 text-sm font-bold '+(productType==='fisik'?'bg-[#14213d] text-white':'text-slate-600')}>Produk Fisik</button><button type="button" onClick={()=>setProductType('digital')} className={'rounded-lg px-4 py-2 text-sm font-bold '+(productType==='digital'?'bg-[#14213d] text-white':'text-slate-600')}>Produk Digital</button></div><button type="button" onClick={()=>{resetForm();setFormOpen(true);}} className="rounded-xl bg-[#f47732] px-4 py-3 text-sm font-bold text-white">+ Tambah Produk</button></div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
        <div className="mt-6">
          {formOpen && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editing?'Edit produk':'Tambah produk'} onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)resetForm();}}><section className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-black">{editing ? 'Ubah data produk' : 'Tambah produk baru'}</h2>
            <p className="mt-1 text-sm text-slate-500">Lengkapi informasi produk, harga, stok, gudang, dan tampilan produk.</p></div><button type="button" disabled={busy} onClick={resetForm} className="rounded-full border px-3 py-1 text-xl">×</button></div>
            <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-bold sm:col-span-2">Nama produk
                <input required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
              </label>
              <label className="block text-sm font-bold">Kategori produk
                <select value={category} onChange={e => setCategory(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"><option value="">Pilih kategori</option>{category && !categories.some(x => x.name === category) && <option value={category}>{category} (kategori lama)</option>}{categories.map(item => <option key={item.id} value={item.name}>{item.name}</option>)}</select>
                <Link href="/seller/kategori" className="mt-2 inline-flex text-xs font-bold text-blue-700">Kelola pilihan kategori →</Link>
              </label>
              <label className="block text-sm font-bold">Harga modal / biaya produk (Rp)
                <input type="number" min="0" step="1" value={modalPrice} onChange={e=>setModalPrice(e.target.value)} placeholder="0" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/>
              </label>
              <label className="block text-sm font-bold">Harga jual (Rp)
                <input required type="number" min="1" step="1" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
              </label>
              {productType === 'fisik' && <section className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"><div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-extrabold text-emerald-900">Paket harga reseller</h3><p className="mt-1 text-xs font-normal text-slate-600">Tambahkan beberapa tingkat harga. Contoh: beli 5 Rp2.000/pcs, beli 10 Rp1.500/pcs.</p></div><button type="button" disabled={resellerTiers.length>=10} onClick={()=>setResellerTiers(old=>[...old,{min_qty:'',price:''}])} className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-50">+ Tambah paket</button></div>{resellerTiers.map((tier,index)=><div key={index} className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-lg bg-white p-3"><label className="text-xs font-bold">Minimal jumlah (pcs)<input type="number" min="2" max="10000" value={tier.min_qty} onChange={e=>setResellerTiers(old=>old.map((x,i)=>i===index?{...x,min_qty:e.target.value}:x))} className="mt-1 w-full rounded-lg border px-2 py-2 text-sm font-normal"/></label><label className="text-xs font-bold">Harga per pcs (Rp)<input type="number" min="1" value={tier.price} onChange={e=>setResellerTiers(old=>old.map((x,i)=>i===index?{...x,price:e.target.value}:x))} className="mt-1 w-full rounded-lg border px-2 py-2 text-sm font-normal"/></label><button type="button" onClick={()=>setResellerTiers(old=>old.filter((_,i)=>i!==index))} className="rounded-lg border px-3 py-2 text-xs font-bold text-red-600">Hapus</button></div>)}{resellerTiers.length===0&&<p className="mt-3 rounded-lg bg-white p-3 text-xs text-slate-500">Belum ada paket harga reseller. Tekan “Tambah paket” untuk membuat tingkat harga.</p>}<label className="mt-3 flex items-start gap-2 text-sm font-bold"><input type="checkbox" checked={showResellerPrice} disabled={!resellerTiers.length} onChange={e=>setShowResellerPrice(e.target.checked)} className="mt-1"/>Tampilkan paket harga reseller di halaman toko online</label><p className="mt-1 pl-6 text-xs text-slate-500">Jumlah paket harus berbeda dan berurutan naik; harga per pcs harus turun pada setiap paket dan lebih rendah dari harga normal.</p></section>}
              <label className="block text-sm font-bold">Margin keuntungan (otomatis)
                <input readOnly value={Number(price)>0 ? (((Number(price)-Number(modalPrice||0))/Number(price))*100).toFixed(1)+'%' : '0.0%'} className="mt-1 w-full rounded-xl border bg-slate-50 px-3 py-3 font-normal text-slate-700" />
              </label>
              {productType === 'fisik' && <section className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-50/50 p-4"><label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={allowCod} onChange={e=>setAllowCod(e.target.checked)} className="mt-1"/><span><b>Izinkan pembayaran COD (Bayar di Tempat)</b><span className="mt-1 block text-xs font-normal text-slate-600">Jika diaktifkan, pembeli dapat memilih COD hanya pada layanan kurir dan wilayah yang mendukung COD. Jika tidak, pilihan COD tidak akan muncul untuk produk ini.</span></span></label></section>}
              {productType === 'fisik' && <section className="sm:col-span-2 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h3 className="text-sm font-extrabold text-violet-950">Variasi produk</h3>
                    <p className="mt-1 text-xs font-normal text-slate-600">Tambahkan ukuran, warna, rasa, atau pilihan lainnya langsung saat membuat produk. Setiap variasi memiliki harga dan stok sendiri.</p></div>
                  <button type="button" disabled={productVariants.length>=100} onClick={()=>setProductVariants(old=>[...old,{name:'',sku:'',price:'0',stock:'0',is_active:true}])} className="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-bold disabled:opacity-50">+ Tambah variasi</button>
                </div>
                {productVariants.length===0 ? <p className="mt-3 rounded-lg bg-white p-3 text-xs text-slate-500">Produk tanpa variasi menggunakan harga dan stok utama produk.</p> :
                  productVariants.map((variant,index)=><div key={variant.id||'new-'+index} className="mt-3 grid gap-2 rounded-xl border bg-white p-3 sm:grid-cols-2">
                    <label className="text-xs font-bold">Nama variasi
                      <input required maxLength={80} value={variant.name} onChange={e=>setProductVariants(old=>old.map((v,i)=>i===index?{...v,name:e.target.value}:v))} placeholder="Contoh: Merah / Ukuran L" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal"/>
                    </label>
                    <label className="text-xs font-bold">SKU (opsional)
                      <input maxLength={60} value={variant.sku} onChange={e=>setProductVariants(old=>old.map((v,i)=>i===index?{...v,sku:e.target.value}:v))} placeholder="SKU variasi" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal"/>
                    </label>
                    <label className="text-xs font-bold">Harga variasi (Rp)
                      <input required type="number" min="0" step="1" value={variant.price} onChange={e=>setProductVariants(old=>old.map((v,i)=>i===index?{...v,price:e.target.value}:v))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal"/>
                      <span className="mt-1 block font-normal text-slate-500">Isi 0 untuk mengikuti harga utama produk.</span>
                    </label>
                    <label className="text-xs font-bold">Stok variasi
                      <input required type="number" min="0" step="1" value={variant.stock} onChange={e=>setProductVariants(old=>old.map((v,i)=>i===index?{...v,stock:e.target.value}:v))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal"/>
                    </label>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2">
                      <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={variant.is_active} onChange={e=>setProductVariants(old=>old.map((v,i)=>i===index?{...v,is_active:e.target.checked}:v))}/>Aktif di toko</label>
                      <button type="button" onClick={()=>setProductVariants(old=>old.filter((_,i)=>i!==index))} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600">Hapus variasi</button>
                    </div>
                  </div>)}
              </section>}
              {productType === 'fisik' && <label className="block text-sm font-bold">Stok tersedia
                <input required type="number" min="0" step="1" value={stock} onChange={e => setStock(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
              </label>}
              {productType === 'fisik' ? <>
                <label className="block text-sm font-bold">Berat produk (gram)<input required type="number" min="1" step="1" value={weightGram} onChange={e => setWeightGram(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/><span className="mt-1 block text-xs font-normal text-slate-500">Digunakan untuk menghitung ongkos kirim.</span></label>
                <label className="block text-sm font-bold">Volume produk (cm³)<input type="number" min="0" step="0.01" value={volume} onChange={e=>setVolume(e.target.value)} placeholder="Isi volume produk" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/></label>
                <label className="block text-sm font-bold sm:col-span-2">Gudang pengiriman<select required value={warehouseId} onChange={e => setWarehouseId(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"><option value="">Pilih gudang aktif</option>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
              </> : <label className="block text-sm font-bold sm:col-span-2">Link akses produk digital<input required type="url" value={digitalLink} onChange={e=>setDigitalLink(e.target.value)} placeholder="https://tautan-akses-produk.com" className="mt-1 w-full rounded-xl border px-3 py-3 font-normal"/><span className="mt-1 block text-xs font-normal text-slate-500">Masukkan tautan untuk mengakses atau mengunduh produk setelah pembelian.</span></label>}
              <section className="sm:col-span-2 rounded-xl border p-3"><div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-extrabold">Tautan marketplace produk</h3><p className="text-xs font-normal text-slate-500">Tambahkan link Shopee, Tokopedia, TikTok Shop, Lazada, dan lainnya. Link yang tidak diisi tidak akan ditampilkan.</p></div><button type="button" onClick={()=>setMarketplaceLinks(old=>old.length<10?[...old,{name:'',url:'',active:true}]:old)} className="shrink-0 rounded-lg border px-3 py-2 text-xs font-bold">+ Tambah link</button></div>{marketplaceLinks.map((link,index)=><div key={index} className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_2fr_auto_auto]"><input value={link.name} onChange={e=>setMarketplaceLinks(old=>old.map((x,i)=>i===index?{...x,name:e.target.value}:x))} placeholder="Nama marketplace" className="min-w-0 rounded-lg border px-3 py-2 text-sm"/><input type="url" value={link.url} onChange={e=>setMarketplaceLinks(old=>old.map((x,i)=>i===index?{...x,url:e.target.value}:x))} placeholder="https://..." className="min-w-0 rounded-lg border px-3 py-2 text-sm"/><label className="flex items-center gap-1 text-xs font-bold"><input type="checkbox" checked={link.active} onChange={e=>setMarketplaceLinks(old=>old.map((x,i)=>i===index?{...x,active:e.target.checked}:x))}/>Aktif</label><button type="button" onClick={()=>setMarketplaceLinks(old=>old.filter((_,i)=>i!==index))} className="rounded-lg border px-3 py-2 text-xs font-bold text-red-600">Hapus</button></div>)}</section>
              <label className="block text-sm font-bold sm:col-span-2">Deskripsi produk
                <textarea rows={3} maxLength={3000} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-3 font-normal" />
              </label>
              <div className="sm:col-span-2">
                <div className="mb-2 flex flex-wrap gap-3">{(editing?.image_urls||[]).filter(url=>!removedPhotos.includes(url)).map((url,i)=><div key={url} className="relative"><img src={url} alt={'Foto produk '+(i+1)} className="h-20 w-20 rounded-xl object-cover"/><button type="button" onClick={()=>setRemovedPhotos(old=>[...old,url])} aria-label="Hapus foto lama" className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-red-600 text-xs font-black text-white">×</button></div>)}{photos.map((file,i)=><div key={file.name+i} className="flex h-20 w-20 flex-col justify-between rounded-xl border bg-slate-50 p-2"><span className="line-clamp-3 break-all text-[10px]">{file.name}</span><button type="button" onClick={()=>setPhotos(old=>old.filter((_,index)=>index!==i))} className="text-left text-xs font-bold text-red-600">Hapus</button></div>)}</div>
                <label className="block text-sm font-bold">Foto produk (maksimal 5)
                  <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => {const picked=Array.from(e.target.files||[]);const retained=(editing?.image_urls||[]).filter(url=>!removedPhotos.includes(url)).length;const slots=Math.max(0,5-retained-photos.length);setPhotos(old=>[...old,...picked.slice(0,slots)]);e.currentTarget.value='';}} className="mt-1 block w-full text-sm font-normal" />
                  <span className="mt-1 block text-xs font-normal text-slate-500">Tambahkan foto JPG, PNG, atau WEBP maksimal 5 MB per foto. Foto lama dapat dihapus atau diganti sebelum disimpan. Maksimal 5 foto total.</span>
                </label>
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-2">
                <button disabled={busy} className="rounded-xl bg-[#14213d] px-5 py-3 font-bold text-white disabled:opacity-60">
                  {busy ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Tambah produk'}
                </button>
                {editing && <button type="button" onClick={resetForm} className="rounded-xl border px-5 py-3 font-bold">Batal</button>}
              </div>
            </form>
          </section></div>}
          <section className="rounded-2xl border bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black">Daftar produk</h2>
              <span className="text-sm text-slate-500">{rows.length} produk</span>
            </div>
            {rows.length ? rows.map(product => (
              <div key={product.id} className="flex items-start gap-3 border-b py-4">
                {product.image_urls?.[0] && <img src={product.image_urls[0]} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{product.name}</p>
                  <p className="text-sm text-slate-500">{money(product.price)} · Modal {money(Number(product.modal_price||0))} · {variantStocks[product.id] !== undefined ? 'Stok variasi '+variantStocks[product.id] : 'Stok '+product.stock} · {product.is_active ? 'Ditampilkan' : 'Draf'} · {product.type==='digital'?'Produk digital':'Volume '+(product.volume_p||'—')+' cm³'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button onClick={() => startEdit(product)} className="rounded-lg border px-3 py-1.5 text-xs font-bold">Ubah</button>
                    {product.type==='fisik' && <Link href={'/seller/produk/'+product.id+'/variasi'} className="rounded-lg border px-3 py-1.5 text-center text-xs font-bold">Variasi</Link>}
                    <button disabled={busy} onClick={() => void toggle(product)} className="rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50">
                      {product.is_active ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                    <button disabled={busy} onClick={() => void remove(product)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50">Hapus</button>
                  </div>
                </div>
              </div>
            )) : <p className="py-8 text-center text-slate-500">Belum ada produk.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}

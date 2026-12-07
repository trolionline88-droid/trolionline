import AdminDropshipSuppliers from '../../../../components/admin-dropship-suppliers';
import Link from 'next/link';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <><div className="mx-auto max-w-6xl px-4 pt-6"><Link href="/admin/supplier-dropship" className="text-sm font-bold text-[#14213d]">← Kembali ke daftar supplier</Link><h1 className="mt-3 text-2xl font-black text-[#14213d]">Detail & Ubah Supplier</h1></div><AdminDropshipSuppliers view="form" supplierId={id}/></>;}

import AdminDropshipSuppliers from '../../../../components/admin-dropship-suppliers';
import Link from 'next/link';
export default function Page(){return <><div className="mx-auto max-w-6xl px-4 pt-6"><Link href="/admin/supplier-dropship" className="text-sm font-bold text-[#14213d]">← Kembali ke daftar supplier</Link></div><AdminDropshipSuppliers view="form"/></>;}

import AdminDropshipProducts from '../../../../components/admin-dropship-products';
import Link from 'next/link';
export default function Page(){return <><div className="mx-auto max-w-6xl px-4 pt-6"><Link href="/admin/produk-dropship" className="text-sm font-bold text-[#14213d]">← Kembali ke daftar produk</Link></div><AdminDropshipProducts view="form"/></>;}

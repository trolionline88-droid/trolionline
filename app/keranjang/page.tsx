import Link from 'next/link';
import CartClient from '../../components/cart-client';
export default function CartPage(){
 return <main className="min-h-screen bg-slate-50 text-slate-900"><header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/" className="text-xl font-black">Troli<span className="text-blue-600">Online</span><span className="text-orange-500">.</span></Link><Link href="/akun" className="text-sm font-bold text-blue-700">Akun saya</Link></div></header><CartClient/><footer className="border-t bg-white py-6 text-center text-sm text-slate-500">© 2026 TROLIONLINE</footer></main>;
}

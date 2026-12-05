import "./globals.css";
export const metadata = { title: "TroliOnline.com - Jualan Online Jadi Gampang", description: "Buat toko online profesional dalam 5 menit" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body className="bg-slate-50 text-slate-900 antialiased">{children}</body></html>);
}

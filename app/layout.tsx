import type { Metadata, Viewport } from "next";
import "./globals.css";

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
const metadataBase = configuredSiteUrl
  ? new URL(configuredSiteUrl.startsWith('http') ? configuredSiteUrl : `https://${configuredSiteUrl}`)
  : undefined;

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: "TROLIONLINE — Toko Online Milikmu",
    template: "%s | TROLIONLINE",
  },
  description:
    "Bangun toko online sendiri, kelola produk dan pesanan, serta kembangkan usaha melalui TROLIONLINE.",
  applicationName: "TROLIONLINE",
  keywords: [
    "TROLIONLINE",
    "toko online",
    "buat toko online",
    "marketplace Indonesia",
    "affiliate",
    "reseller",
    "harga grosir",
  ],
  openGraph: {
    type: "website",
    siteName: "TROLIONLINE",
    title: "TROLIONLINE — Toko Online Milikmu",
    description:
      "Satu tempat untuk membangun toko online, mengelola produk, dan memantau pesanan.",
    locale: "id_ID",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="bg-slate-50 text-slate-900 antialiased compact-ui">{children}</body>
    </html>
  );
}

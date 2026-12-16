'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

type Item = { label: string; href?: string; hint?: string; external?: boolean };
type Group = { title: string; items: Item[] };

export default function DashboardShell({
  role,
  children,
  storeHref,
}: {
  role: 'seller' | 'admin';
  children: ReactNode;
  storeHref?: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const update = () => {
      setIsDesktop(media.matches);
      // Jangan biarkan drawer mobile tetap terbuka ketika ukuran layar berubah.
      if (media.matches) setOpen(false);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open && !isDesktop ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open, isDesktop]);

  const sellerGroups: Group[] = [
    { title: 'MENU UMUM', items: [
      { label: 'Dashboard', href: '/seller' },
      { label: 'Notifikasi', href: '/seller/notifikasi' },
      { label: 'Info Akun', href: '/seller/info-akun' },
    ] },
    { title: 'MENU TROLIONLINE', items: [
      { label: 'Lihat Toko Saya', href: storeHref || undefined, external: true, hint: storeHref ? '' : 'Lengkapi alamat toko terlebih dahulu' },
      { label: 'Produk Saya', href: '/seller/produk' },
      { label: 'Kategori Produk', href: '/seller/kategori' },
      { label: 'Promo dan Diskon', href: '/seller/promo' },
      { label: 'Landing Page Builder', href: '/seller/landing-page' },
      { label: 'Pesanan', href: '/seller/pesanan' },
      { label: 'Gudang', href: '/seller/gudang' },
      { label: 'Banner & Info', href: '/seller/banner' },
    ] },
    { title: 'MENU MULTIDROPSHIP', items: [
      { label: 'Dashboard', href: '/seller/multidropship' },
      { label: 'Katalog Dropship', href: '/seller/katalog-dropship' },
      { label: 'Produk Dropship Saya', href: '/seller/produk-dropship' },
      { label: 'Gudang Mitra', href: '/seller/supplier-dropship' },
      { label: 'Pesanan Saya', href: '/seller/pesanan-dropship' },
    ] },
    { title: 'PENGATURAN', items: [
      { label: 'Domain Toko', href: '/seller/domain' },
      { label: 'Pengaturan Toko, Pixel & Media Sosial', href: '/seller/pengaturan' },
      { label: 'Metode Pembayaran', href: '/seller/pembayaran' },
    ] },
  ];

  const adminGroups: Group[] = [
    { title: 'MENU TROLIONLINE', items: [
      { label: 'Dashboard', href: '/admin' },
      { label: 'Notifikasi', href: '/admin/notifikasi' },
      { label: 'Aktivitas Admin', href: '/admin/aktivitas' },
      { label: 'Kelola Member', href: '/admin/keanggotaan' },
      { label: 'Domain Toko', href: '/admin/domain-toko' },
      { label: 'Pengiriman', href: '/admin/pengiriman' },
      { label: 'Status Integrasi', href: '/admin/status-integrasi' },
      { label: 'Penarikan Saldo', href: '/admin/withdrawals' },
    ] },
    { title: 'MENU MULTIDROPSHIP', items: [
      { label: 'Dashboard', href: '/admin/multidropship' },
      { label: 'Produk', href: '/admin/produk-dropship' },
      { label: 'Supplier/Gudang', href: '/admin/supplier-dropship' },
      { label: 'Kategori Produk', href: '/admin/kategori-dropship' },
      { label: 'Pesanan Dropship', href: '/admin/pesanan-dropship' },
    ] },
    { title: 'PENGATURAN', items: [
      { label: 'Platform', href: '/admin/pengaturan' },
      { label: 'Ekspor Data', href: '/admin/ekspor' },
    ] },
  ];

  const groups = role === 'seller' ? sellerGroups : adminGroups;
  const base = role === 'seller' ? '/seller' : '/admin';
  const isPath = (prefix: string) => pathname === prefix || pathname.startsWith(prefix + '/');
  const section = role === 'seller'
    ? (['/seller/multidropship', '/seller/katalog-dropship', '/seller/produk-dropship', '/seller/supplier-dropship', '/seller/pesanan-dropship'].some(isPath)
        ? 'multidropship'
        : ['/seller/domain', '/seller/pengaturan', '/seller/pembayaran'].some(isPath)
          ? 'settings'
          : ['/seller/produk', '/seller/kategori', '/seller/promo', '/seller/landing-page', '/seller/pesanan', '/seller/gudang', '/seller/banner'].some(isPath)
            ? 'trolionline'
            : 'general')
    : (['/admin/multidropship', '/admin/produk-dropship', '/admin/supplier-dropship', '/admin/kategori-dropship', '/admin/pesanan-dropship'].some(isPath)
        ? 'multidropship'
        : ['/admin/pengaturan', '/admin/ekspor'].some(isPath)
          ? 'settings'
          : 'trolionline');
  const brand = (
    <Link href={base} onClick={() => setOpen(false)} className="flex items-center gap-1 text-xl font-black tracking-tight text-[#172033]">
      troli<span className="text-[#f47732]">online.</span>
    </Link>
  );

  const nav = (
    <nav aria-label="Navigasi dashboard" className="space-y-5">
      {groups.map((group, index) => {
        const groupActive = group.items.some((item) =>
          !!item.href && (pathname === item.href || (item.href !== base && pathname.startsWith(item.href + '/'))),
        );
        const expanded = expandedGroups[group.title] ?? true;
        const groupId = `dashboard-nav-group-${role}-${index}`;
        const groupStyle = group.title === 'MENU TROLIONLINE'
          ? 'bg-[#F9D8BC] text-[#75421F]'
          : group.title === 'MENU MULTIDROPSHIP'
            ? 'bg-[#D5E9F8] text-[#245477]'
            : group.title === 'MENU UMUM'
              ? 'bg-[#D9EBDD] text-[#315B3C]'
              : 'bg-[#FFF2D9] text-[#665332]';

        return (
          <section key={group.title} className="rounded-xl bg-white p-2 shadow-sm">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={groupId}
              onClick={() => setExpandedGroups((current) => ({ ...current, [group.title]: !expanded }))}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-black tracking-[.12em] transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f47732] ${groupStyle}`}
            >
              <span>{group.title}</span>
              <span aria-hidden="true" className={`text-sm transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>⌄</span>
            </button>
            <div id={groupId} hidden={!expanded} className={expanded ? 'pt-2' : 'hidden'}>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = !!item.href && (
                    pathname === item.href || (item.href !== base && pathname.startsWith(item.href + '/'))
                  );
                  return item.href ? (
                    <Link
                      key={group.title + item.label}
                      href={item.href}
                      target={item.external ? '_blank' : undefined}
                      rel={item.external ? 'noopener noreferrer' : undefined}
                      aria-current={active ? 'page' : undefined}
                      title={item.hint}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-10 items-center justify-between rounded-xl border border-slate-100 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f47732] ${active ? 'border-[#f47732] bg-orange-50 text-[#a84613] shadow-sm' : ''}`}
                    >
                      <span>{item.label}</span>
                      {active && <span aria-hidden="true" className="text-xs">●</span>}
                    </Link>
                  ) : (
                    <div key={group.title + item.label} title={item.hint} aria-disabled="true" className="flex min-h-10 items-center rounded-xl px-3 py-2 text-sm text-slate-300">
                      {item.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </nav>
  );

  return (
    <div className={`dashboard-shell dashboard-shell-${role} min-h-screen overflow-x-hidden bg-[#f5f6f8]`}>
      {open && !isDesktop && (
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-slate-950/65 lg:hidden"
        />
      )}

      <aside
        id="dashboard-sidebar"
        aria-label="Menu utama"
        aria-hidden={!open && !isDesktop}
        inert={!open && !isDesktop}
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(84vw,280px)] flex-col border-r border-white/10 bg-[#FFF9EF] px-4 py-5 shadow-2xl transition-transform duration-300 ease-in-out lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="mb-5 flex items-center justify-between px-2">
          {brand}
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup menu" className="rounded-lg p-2 text-slate-700 hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f47732] lg:hidden">✕</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">{nav}</div>
        <div className="mt-5 border-t border-slate-300 pt-4">
          <form action="/auth/signout" method="post">
            <button type="submit" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-left text-sm font-bold text-slate-800 hover:bg-slate-50">↪ Keluar</button>
          </form>
          <p className="mt-3 px-2 text-[10px] text-slate-600">TROLIONLINE · Ruang usaha digitalmu</p>
        </div>
      </aside>

      <div className="min-w-0 lg:pl-[280px]">
        <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
            aria-expanded={open}
            aria-controls="dashboard-sidebar"
            className="grid h-10 w-10 place-items-center rounded-xl bg-[#101d38] text-lg text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f47732]"
          >☰</button>
          <div className="text-base font-black text-[#101d38]">troli<span className="text-[#f47732]">online.</span></div>
          <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-slate-500">{role === 'seller' ? 'Seller' : 'Admin'}</span>
        </div>
        <div className="dashboard-content pt-14 lg:pt-0" data-section={section}>{children}</div>
      </div>
    </div>
  );
}

export default function Loading() {
  return <main className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-5 py-12">
    <div className="w-full max-w-sm rounded-3xl border bg-white p-8 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" aria-label="Memuat"/>
      <h1 className="mt-5 text-lg font-black">Sedang menyiapkan halaman</h1>
      <p className="mt-2 text-sm text-slate-500">Mohon tunggu sebentar.</p>
    </div>
  </main>;
}

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Terjadi kendala saat memuat data. Silakan coba muat ulang halaman.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error?.includes('Quota exceeded')) {
        readable = 'Batas kuota penyimpanan harian tercapai. Data lokal tetap aman di perangkatmu.';
      } else if (parsed?.error?.toLowerCase().includes('permission')) {
        readable = 'Sesi akun perlu disegarkan agar akses data cloud kembali berjalan.';
      }
    } catch {
      if (error.message.includes('Quota exceeded')) {
        readable = 'Batas kuota penyimpanan harian tercapai. Data lokal tetap aman di perangkatmu.';
      }
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF5EC] p-6">
          <div className="max-w-sm w-full rounded-3xl bg-[#FFFDF9] border border-cream-300 shadow-sm p-6 text-center space-y-4">
            <h1 className="text-lg font-extrabold text-cocoa-900">Catatan BAB</h1>
            <p className="text-sm text-cocoa-700 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

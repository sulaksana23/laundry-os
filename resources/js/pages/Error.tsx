import { ButtonLink } from '@/components/ui';

const messages: Record<number, string> = {
    403: 'Akun Anda tidak punya izin untuk membuka halaman ini. Hubungi pemilik usaha.',
    404: 'Halaman tidak ditemukan.',
    419: 'Halaman ini sudah kedaluwarsa. Muat ulang lalu coba lagi.',
    429: 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.',
};

export default function ErrorPage({ status = 500 }: { status?: number }) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-[40px] font-bold text-accent tabular-nums">{status}</p>
            <p className="max-w-sm text-[14px] text-muted">
                {messages[status] ?? 'Terjadi kesalahan pada aplikasi. Coba lagi beberapa saat lagi.'}
            </p>
            <ButtonLink href="/">Kembali ke Ringkasan</ButtonLink>
        </div>
    );
}

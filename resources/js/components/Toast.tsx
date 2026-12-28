import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import { Icon } from '@/components/icons';
import { cn } from '@/components/ui';

/** Pesan hasil aksi dari server. Pesan gagal tetap tampil sampai ditutup. */
export default function Toast() {
    const flash = usePage().flash as { toast?: unknown; error?: unknown };
    const [shown, setShown] = useState<{ text: string; failed: boolean } | null>(null);

    useEffect(() => {
        const failed = typeof flash.error === 'string';
        const text = failed ? flash.error : flash.toast;
        if (typeof text !== 'string') return;

        setShown({ text, failed });
        if (failed) return;
        const timer = setTimeout(() => setShown(null), 4000);
        return () => clearTimeout(timer);
    }, [flash]);

    if (!shown) return null;

    return (
        <div
            role={shown.failed ? 'alert' : 'status'}
            className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md animate-[toast-in_.2s_ease-out] items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-[13px] shadow-xl md:right-6 md:bottom-6 md:left-auto md:mx-0"
        >
            <Icon
                name={shown.failed ? 'alert' : 'check'}
                className={cn('mt-0.5 size-4 shrink-0', shown.failed ? 'text-danger' : 'text-success')}
            />
            <p className="flex-1">{shown.text}</p>
            <button type="button" onClick={() => setShown(null)} aria-label="Tutup pesan" className="text-muted">
                <Icon name="close" className="size-4" />
            </button>
        </div>
    );
}

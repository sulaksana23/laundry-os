import { Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

import Toast from '@/components/Toast';

export default function AuthLayout({
    title,
    heading,
    description,
    children,
}: {
    title: string;
    heading: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <>
            <Head title={`${title} — LaundryOS`} />
            <div className="flex min-h-screen items-center justify-center p-4">
                <div className="w-full max-w-sm">
                    <div className="mb-6 text-center">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5 text-[18px] font-bold tracking-tight"
                        >
                            <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                                L
                            </span>
                            <span>
                                Laundry<span className="text-accent">OS</span>
                            </span>
                        </Link>
                        <h1 className="mt-5 text-[20px] font-bold tracking-tight">{heading}</h1>
                        {description && <p className="text-[13px] text-muted">{description}</p>}
                    </div>
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">{children}</div>
                </div>
            </div>
            <Toast />
        </>
    );
}

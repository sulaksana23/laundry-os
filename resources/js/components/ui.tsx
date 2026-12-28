import { Link } from '@inertiajs/react';
import type { ComponentProps, ReactNode } from 'react';

import type { OrderStatus, PaymentMethod, PaymentStatus } from '@/types';

export function cn(...classes: Array<string | false | null | undefined>) {
    return classes.filter(Boolean).join(' ');
}

export const orderStatusLabels: Record<OrderStatus, string> = {
    received: 'Diterima',
    washing: 'Dicuci',
    drying: 'Dikeringkan',
    ironing: 'Disetrika',
    ready: 'Siap diambil',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
};

const orderStatusTone: Record<OrderStatus, string> = {
    received: 'bg-surface-hover text-foreground',
    washing: 'bg-warning/12 text-warning',
    drying: 'bg-warning/12 text-warning',
    ironing: 'bg-warning/12 text-warning',
    ready: 'bg-accent-soft text-accent',
    completed: 'bg-success/12 text-success',
    cancelled: 'bg-danger/12 text-danger',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap',
                orderStatusTone[status],
            )}
        >
            {orderStatusLabels[status]}
        </span>
    );
}

const paymentStatusLabels: Record<PaymentStatus, string> = {
    unpaid: 'Belum bayar',
    partial: 'Sebagian',
    paid: 'Lunas',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap',
                status === 'paid' && 'bg-success/12 text-success',
                status === 'partial' && 'bg-warning/12 text-warning',
                status === 'unpaid' && 'bg-danger/12 text-danger',
            )}
        >
            {paymentStatusLabels[status]}
        </span>
    );
}

export function formatRupiah(value: string | number | null | undefined) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value ?? 0));
}

/** 6.500 dari server berarti enam setengah, jadi ditulis 6,5. */
export function formatQty(value: string | number | null | undefined) {
    return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(Number(value ?? 0));
}

/** Nomor lama memakai UUID yang panjang; di daftar cukup potongannya. */
export function orderCode(id: string) {
    return id.length > 20 ? `${id.slice(0, 12)}…` : id;
}

export function paymentStatus(order: { amount: number; paid_amount: number }): PaymentStatus {
    if (order.paid_amount >= order.amount) return 'paid';
    return order.paid_amount > 0 ? 'partial' : 'unpaid';
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
    cash: 'Tunai',
    transfer: 'Transfer',
    qris: 'QRIS',
    other: 'Lainnya',
};

export function formatDate(value: string | null | undefined) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value));
}

export function formatDateTime(value: string | null | undefined) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

export function Spinner({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" className={cn('size-3.5 animate-spin', className)} aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-20" />
            <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
    );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const buttonBase =
    'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const buttonStyles: Record<Variant, string> = {
    primary: 'bg-accent text-accent-foreground hover:opacity-90',
    secondary: 'border border-border bg-surface-raised text-foreground hover:bg-surface-hover',
    ghost: 'text-muted hover:bg-surface-hover hover:text-foreground',
    danger: 'border border-border bg-surface-raised text-danger hover:bg-surface-hover',
};

export function Button({
    variant = 'primary',
    loading = false,
    className,
    children,
    disabled,
    ...props
}: ComponentProps<'button'> & { variant?: Variant; loading?: boolean }) {
    return (
        <button
            className={cn(buttonBase, buttonStyles[variant], className)}
            disabled={disabled || loading}
            aria-busy={loading}
            {...props}
        >
            {loading && <Spinner />}
            {children}
        </button>
    );
}

export function ButtonLink({
    variant = 'primary',
    className,
    ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
    return <Link className={cn(buttonBase, buttonStyles[variant], className)} {...props} />;
}

export const inputClass =
    'block h-9 w-full rounded-xl border border-border bg-surface px-3 text-[13px] text-foreground placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none';

export function Field({
    label,
    name,
    error,
    hint,
    children,
    className,
}: {
    label: string;
    name: string;
    error?: string;
    hint?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={className}>
            <label htmlFor={name} className="mb-1 block text-[12px] font-medium text-muted">
                {label}
            </label>
            {children}
            {hint && !error && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
            {error && (
                <p className="mt-1 text-[12px] text-danger" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <div className={cn('min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm', className)}>
            {children}
        </div>
    );
}

export function CardHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
}) {
    return (
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
                <h2 className="text-[14px] font-semibold">{title}</h2>
                {description && <p className="text-[12px] text-muted">{description}</p>}
            </div>
            {actions}
        </div>
    );
}

export function Stat({
    label,
    value,
    hint,
    tone,
    href,
}: {
    label: string;
    value: string | number;
    hint?: ReactNode;
    tone?: string;
    href?: string;
}) {
    const body = (
        <>
            <p className="text-[12px] font-medium text-muted">{label}</p>
            <p className={cn('mt-1 text-[20px] font-bold tracking-tight tabular-nums md:text-[22px]', tone)}>{value}</p>
            {hint && <div className="mt-0.5 text-[12px] text-muted">{hint}</div>}
        </>
    );
    const box = 'block min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm';

    return href ? (
        <Link href={href} className={cn(box, 'transition-colors hover:border-accent')}>
            {body}
        </Link>
    ) : (
        <div className={box}>{body}</div>
    );
}

export function MethodSelect({ id = 'method', name = 'method' }: { id?: string; name?: string }) {
    return (
        <select id={id} name={name} aria-label="Metode pembayaran" className={inputClass}>
            {Object.entries(paymentMethodLabels).map(([value, label]) => (
                <option key={value} value={value}>
                    {label}
                </option>
            ))}
        </select>
    );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
    return (
        <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
            <p className="text-[13px] font-medium">{title}</p>
            {description && <p className="text-[12px] text-muted">{description}</p>}
        </div>
    );
}

/** Label halaman bawaan server berbahasa Inggris. */
const pageLabel = (label: string) => label.replace('Previous', 'Sebelumnya').replace('Next', 'Berikutnya');

export function Pagination({ links }: { links?: Array<{ url: string | null; label: string; active: boolean }> }) {
    if (!links || links.length <= 3) return null;

    return (
        <nav
            className="flex flex-wrap items-center gap-1 border-t border-border px-4 py-3"
            aria-label="Navigasi halaman"
        >
            {links.map((link, index) =>
                link.url ? (
                    <Link
                        key={index}
                        href={link.url}
                        className={cn(
                            'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-border px-2 text-[12px]',
                            link.active ? 'bg-accent text-accent-foreground' : 'text-muted hover:bg-surface-hover',
                        )}
                        dangerouslySetInnerHTML={{ __html: pageLabel(link.label) }}
                    />
                ) : (
                    <span
                        key={index}
                        className="inline-flex h-8 min-w-8 items-center justify-center px-2 text-[12px] text-muted opacity-50"
                        dangerouslySetInnerHTML={{ __html: pageLabel(link.label) }}
                    />
                ),
            )}
        </nav>
    );
}

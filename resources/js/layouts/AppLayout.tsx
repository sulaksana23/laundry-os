import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Icon, type IconName } from '@/components/icons';
import Toast from '@/components/Toast';
import { cn, orderCode } from '@/components/ui';
import type { SharedProps, UserRole } from '@/types';

/** `roles` kosong berarti menu untuk semua staf. */
type NavItem = { name: string; href: string; icon: IconName; roles?: UserRole[] };

const desk: UserRole[] = ['owner', 'cashier'];
const owner: UserRole[] = ['owner'];

const allowed = (items: NavItem[], role?: UserRole) =>
    items.filter((item) => !item.roles || (role && item.roles.includes(role)));

const navigation: { title: string; items: NavItem[] }[] = [
    {
        title: 'Operasional',
        items: [
            { name: 'Ringkasan', href: '/', icon: 'home' },
            { name: 'Pesanan', href: '/orders', icon: 'receipt' },
            { name: 'Papan Produksi', href: '/orders/board', icon: 'board' },
            { name: 'Belum Diambil', href: '/orders/pickup', icon: 'clock', roles: desk },
            { name: 'Pelanggan', href: '/customers', icon: 'users', roles: desk },
            { name: 'Transfer Cabang', href: '/transfers', icon: 'transfer', roles: desk },
        ],
    },
    {
        title: 'Layanan & Stok',
        items: [
            { name: 'Layanan', href: '/services', icon: 'tag' },
            { name: 'Persediaan', href: '/inventory', icon: 'box' },
            { name: 'Resep', href: '/recipes', icon: 'flask', roles: owner },
        ],
    },
    {
        title: 'Keuangan',
        items: [
            { name: 'Kas & Pengeluaran', href: '/finance', icon: 'wallet', roles: desk },
            { name: 'Rekonsiliasi', href: '/finance/reconciliation', icon: 'scale', roles: owner },
            { name: 'Laporan', href: '/reports', icon: 'chart', roles: owner },
        ],
    },
    {
        title: 'Sistem',
        items: [
            { name: 'Audit Log', href: '/audit', icon: 'history', roles: owner },
            { name: 'Pengaturan', href: '/settings', icon: 'settings' },
        ],
    },
];

const shortcuts: NavItem[] = [
    { name: 'Ringkasan', href: '/', icon: 'home' },
    { name: 'Pesanan', href: '/orders', icon: 'receipt' },
    { name: 'Baru', href: '/orders/new', icon: 'plus', roles: desk },
    { name: 'Papan', href: '/orders/board', icon: 'board' },
];

/** Menu yang cocok dengan halaman sekarang: alamat terpanjang yang menjadi awalannya. */
function currentItem(path: string, items: NavItem[]) {
    return items
        .filter(({ href }) => path === href || (href !== '/' && path.startsWith(`${href}/`)))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function ThemeButton() {
    const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');

    function toggle() {
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        try {
            localStorage.setItem('tema', dark ? 'terang' : 'gelap');
        } catch {
            // Penyimpanan diblokir: temanya hanya berlaku sampai halaman dimuat ulang.
        }
        setDark(!dark);
    }

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={dark ? 'Pakai tema terang' : 'Pakai tema gelap'}
            title={dark ? 'Tema terang' : 'Tema gelap'}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:text-foreground"
        >
            <Icon name={dark ? 'sun' : 'moon'} className="size-4" />
        </button>
    );
}

type SearchResult = {
    orders: Array<{ id: string; service_name_snapshot: string; status: string }>;
    customers: Array<{ id: string; name: string; phone: string }>;
};

function GlobalSearch() {
    const [term, setTerm] = useState('');
    const [results, setResults] = useState<SearchResult | null>(null);
    const [open, setOpen] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (timer.current) clearTimeout(timer.current);

        if (term.trim().length < 2) {
            setResults(null);
            return;
        }

        timer.current = setTimeout(() => {
            fetch(`/api/search?search=${encodeURIComponent(term.trim())}`, {
                headers: { Accept: 'application/json' },
            })
                .then((response) => (response.ok ? response.json() : null))
                .then((data) => {
                    setResults(data);
                    setOpen(true);
                })
                .catch(() => setResults(null));
        }, 250);

        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [term]);

    const hasResults = results && (results.orders.length > 0 || results.customers.length > 0);

    return (
        <div className="relative min-w-0 flex-1 md:max-w-sm">
            <div className="flex h-9 items-center gap-2 rounded-xl border border-border bg-surface px-3">
                <Icon name="search" className="size-3.5 text-muted" />
                <input
                    type="search"
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    placeholder="Cari pesanan atau pelanggan"
                    aria-label="Pencarian global"
                    className="w-full min-w-0 bg-transparent text-[13px] text-foreground placeholder:text-muted focus:outline-none"
                />
            </div>

            {open && term.trim().length >= 2 && (
                <div className="absolute inset-x-0 top-11 z-40 min-w-64 rounded-2xl border border-border bg-surface p-2 shadow-xl">
                    {!hasResults && <p className="px-2 py-1.5 text-[13px] text-muted">Tidak ada hasil.</p>}

                    {results && results.orders.length > 0 && (
                        <div className="mb-1">
                            <p className="px-2 py-1 text-[11px] text-muted">Pesanan</p>
                            {results.orders.map((order) => (
                                <Link
                                    key={order.id}
                                    href={`/orders/${order.id}`}
                                    className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-[13px] hover:bg-surface-hover"
                                >
                                    <span className="font-medium text-accent">{orderCode(order.id)}</span>
                                    <span className="truncate text-muted">{order.service_name_snapshot}</span>
                                </Link>
                            ))}
                        </div>
                    )}

                    {results && results.customers.length > 0 && (
                        <div>
                            <p className="px-2 py-1 text-[11px] text-muted">Pelanggan</p>
                            {results.customers.map((customer) => (
                                <Link
                                    key={customer.id}
                                    href={`/customers/${customer.id}`}
                                    className="flex items-center justify-between gap-2 rounded-md px-2 py-2 text-[13px] hover:bg-surface-hover"
                                >
                                    <span>{customer.name}</span>
                                    <span className="text-muted tabular-nums">{customer.phone}</span>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function AppLayout({
    title,
    heading,
    description,
    actions,
    children,
}: {
    title: string;
    heading?: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
}) {
    const { props, url } = usePage<SharedProps>();
    const user = props.auth.user;
    const role = user?.role;
    const menu = navigation
        .map((group) => ({ ...group, items: allowed(group.items, role) }))
        .filter((group) => group.items.length > 0);
    const quick = allowed(shortcuts, role);
    const [open, setOpen] = useState(false);
    const path = url.split('?')[0];
    const active = currentItem(
        path,
        menu.flatMap((group) => group.items),
    );
    const activeShortcut = currentItem(path, quick);

    return (
        <>
            <Head title={`${title} — LaundryOS`} />

            <div className="flex min-h-screen">
                <aside
                    className={cn(
                        'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-border bg-surface transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0',
                        open ? 'translate-x-0' : 'invisible -translate-x-full md:visible',
                    )}
                >
                    <div className="flex h-16 items-center justify-between px-5">
                        <Link href="/" className="flex items-center gap-2.5 text-[16px] font-bold tracking-tight">
                            <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-[15px] text-accent-foreground">
                                L
                            </span>
                            <span>
                                Laundry<span className="text-accent">OS</span>
                            </span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="text-muted md:hidden"
                            aria-label="Tutup navigasi"
                        >
                            <Icon name="close" className="size-5" />
                        </button>
                    </div>

                    <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Navigasi utama">
                        {menu.map((group) => (
                            <div key={group.title} className="mt-3 first:mt-0">
                                <p className="px-3 pb-1 text-[12px] font-medium text-muted">{group.title}</p>
                                <ul className="flex flex-col gap-0.5">
                                    {group.items.map((item) => (
                                        <li key={item.href}>
                                            <Link
                                                href={item.href}
                                                aria-current={active === item.href ? 'page' : undefined}
                                                className={cn(
                                                    'flex h-9 items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium',
                                                    active === item.href
                                                        ? 'bg-accent-soft text-accent'
                                                        : 'text-muted hover:bg-surface-hover hover:text-foreground',
                                                )}
                                            >
                                                <Icon name={item.icon} className="size-4" />
                                                {item.name}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2.5 border-t border-border p-4">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
                            {user?.full_name.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold">{user?.full_name}</p>
                            <p className="truncate text-[12px] text-muted">{user?.email}</p>
                        </div>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            title="Keluar"
                            aria-label="Keluar"
                            className="text-muted hover:text-foreground"
                        >
                            <Icon name="logout" className="size-4" />
                        </Link>
                    </div>
                </aside>

                {open && (
                    <button
                        type="button"
                        className="fixed inset-0 z-30 bg-black/50 md:hidden"
                        onClick={() => setOpen(false)}
                        aria-label="Tutup navigasi"
                    />
                )}

                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-20 flex h-16 items-center gap-2.5 border-b border-border bg-background px-4 md:px-6">
                        <GlobalSearch />
                        <div className="ml-auto flex items-center gap-2.5">
                            <ThemeButton />
                            {quick.some((item) => item.href === '/orders/new') && (
                                <Link
                                    href="/orders/new"
                                    className="hidden h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-accent-foreground hover:opacity-90 md:inline-flex"
                                >
                                    <Icon name="plus" className="size-4" />
                                    Pesanan Baru
                                </Link>
                            )}
                        </div>
                    </header>

                    <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 p-4 pb-24 md:p-6">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h1 className="text-[20px] font-bold tracking-tight break-words">{heading ?? title}</h1>
                                {description && <p className="text-[13px] text-muted">{description}</p>}
                            </div>
                            {actions}
                        </div>

                        {children}
                    </main>
                </div>

                <nav
                    aria-label="Jalan pintas"
                    className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
                >
                    {quick.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={activeShortcut === item.href ? 'page' : undefined}
                            className={cn(
                                'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                                activeShortcut === item.href ? 'text-accent' : 'text-muted',
                            )}
                        >
                            <Icon name={item.icon} className="size-5" />
                            {item.name}
                        </Link>
                    ))}
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted"
                    >
                        <Icon name="menu" className="size-5" />
                        Menu
                    </button>
                </nav>
            </div>
            <Toast />
        </>
    );
}

import { router } from '@inertiajs/react';
import { useState } from 'react';

import OrderList from '@/components/OrderList';
import { Button, ButtonLink, Card, CardHeader, EmptyState, Pagination, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import type { CustomerNames, ExtraSummaries, Order, Paginated } from '@/types';

type Props = {
    orders: Paginated<Order>;
    names: CustomerNames;
    extras: ExtraSummaries;
    today: string;
    filters: { search?: string; status?: string; due?: string; payment?: string };
};

const statuses = [
    ['', 'Semua status'],
    ['received', 'Diterima'],
    ['washing', 'Dicuci'],
    ['drying', 'Dikeringkan'],
    ['ironing', 'Disetrika'],
    ['ready', 'Siap diambil'],
    ['completed', 'Selesai'],
    ['cancelled', 'Dibatalkan'],
];

export default function OrdersIndex({ orders, filters, names, extras, today }: Props) {
    const { isOwner } = useRole();
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? '');
    const [due, setDue] = useState(filters.due ?? '');
    const [payment, setPayment] = useState(filters.payment ?? '');

    const apply = (event: React.FormEvent) => {
        event.preventDefault();
        router.get('/orders', { search, status, due, payment }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout title="Pesanan" description="Kelola pesanan cucian cabang">
            <Card>
                <CardHeader
                    title="Daftar Pesanan"
                    description={`${orders.total ?? orders.data.length} pesanan`}
                    actions={
                        isOwner && (
                            <div className="flex gap-2">
                                <ButtonLink href="/orders/import" variant="secondary">
                                    Impor
                                </ButtonLink>
                                <a
                                    href="/orders/export"
                                    className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-raised px-3.5 text-[13px] font-semibold hover:bg-surface-hover"
                                >
                                    Ekspor
                                </a>
                            </div>
                        )
                    }
                />

                <form onSubmit={apply} className="grid grid-cols-2 gap-2 border-b border-border p-4 lg:flex">
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Cari nama, telepon, atau nomor"
                        aria-label="Cari pesanan"
                        className={`${inputClass} col-span-2 lg:max-w-xs`}
                    />
                    <select
                        value={status}
                        onChange={(event) => setStatus(event.target.value)}
                        aria-label="Filter status"
                        className={`${inputClass} lg:max-w-[170px]`}
                    >
                        {statuses.map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <select
                        value={due}
                        onChange={(event) => setDue(event.target.value)}
                        aria-label="Filter jatuh tempo"
                        className={`${inputClass} lg:max-w-[190px]`}
                    >
                        <option value="">Semua jatuh tempo</option>
                        <option value="today">Jatuh tempo hari ini</option>
                        <option value="overdue">Terlambat</option>
                    </select>
                    <select
                        value={payment}
                        onChange={(event) => setPayment(event.target.value)}
                        aria-label="Filter pembayaran"
                        className={`${inputClass} lg:max-w-[190px]`}
                    >
                        <option value="">Semua pembayaran</option>
                        <option value="unpaid">Belum lunas</option>
                        <option value="paid">Lunas</option>
                    </select>
                    <Button type="submit" variant="secondary">
                        Terapkan
                    </Button>
                </form>

                {orders.data.length === 0 ? (
                    <EmptyState title="Tidak ada pesanan" description="Ubah filter atau buat pesanan baru." />
                ) : (
                    <OrderList orders={orders.data} names={names} extras={extras} today={today} />
                )}

                <Pagination links={orders.links} />
            </Card>
        </AppLayout>
    );
}

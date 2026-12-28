import { router } from '@inertiajs/react';
import { useState } from 'react';

import { Card, CardHeader, EmptyState, Pagination, formatDateTime, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Paginated } from '@/types';

type AuditEvent = {
    id: string;
    actor_id: string;
    action: string;
    entity_type: string;
    entity_id: string;
    metadata: Record<string, unknown>;
    created_at: string;
};

const actionLabels: Record<string, string> = {
    'backup.restored': 'Backup dipulihkan',
    'branch.created': 'Cabang ditambahkan',
    'customer.updated': 'Data pelanggan diubah',
    'expense.deleted': 'Pengeluaran dihapus',
    'order.updated': 'Pesanan diubah',
    'recipe.deleted': 'Resep dihapus',
    'staff.password_reset': 'Kata sandi staf direset',
    'customer.imported': 'Pelanggan diimpor',
    'finance.reconciliation_ignored': 'Mutasi diabaikan',
    'finance.reconciliation_imported': 'Mutasi diimpor',
    'finance.reconciliation_matched': 'Mutasi dicocokkan',
    'inventory.auto_used': 'Stok terpakai otomatis',
    'license.activated': 'Lisensi diaktifkan',
    'order.cancelled': 'Pesanan dibatalkan',
    'order.notified': 'Pesan pelanggan dicatat',
    'order.refunded': 'Refund dicatat',
    'orders.imported': 'Pesanan diimpor',
    'order.status_changed': 'Status pesanan berubah',
    'order.transferred_in': 'Pesanan masuk dari cabang lain',
    'order.transferred_out': 'Pesanan pindah ke cabang lain',
    'recipe.created': 'Resep ditambahkan',
    'staff.updated': 'Data staf diubah',
    'user.password_changed': 'Kata sandi diganti',
};

type Props = {
    events: Paginated<AuditEvent>;
    filters: { search?: string };
};

export default function AuditIndex({ events, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');

    return (
        <AppLayout title="Audit Log" description="Jejak aktivitas penting pada cabang">
            <Card>
                <CardHeader title="Peristiwa Audit" />
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        router.get('/audit', { search }, { preserveState: true, replace: true });
                    }}
                    className="border-b border-border p-4"
                >
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Cari aksi, tipe, atau id entitas"
                        aria-label="Cari audit"
                        className={`${inputClass} max-w-sm`}
                    />
                </form>

                {events.data.length === 0 ? (
                    <EmptyState title="Belum ada peristiwa" />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px]">
                            <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                <tr>
                                    <th className="px-4 py-2.5 font-medium">Waktu</th>
                                    <th className="px-4 py-2.5 font-medium">Aksi</th>
                                    <th className="px-4 py-2.5 font-medium">Entitas</th>
                                    <th className="px-4 py-2.5 font-medium">ID</th>
                                    <th className="px-4 py-2.5 font-medium">Detail</th>
                                </tr>
                            </thead>
                            <tbody>
                                {events.data.map((event) => (
                                    <tr key={event.id} className="border-t border-border hover:bg-surface-hover">
                                        <td className="px-4 py-2.5 whitespace-nowrap text-muted">
                                            {formatDateTime(event.created_at)}
                                        </td>
                                        <td className="px-4 py-2.5 font-medium">
                                            {actionLabels[event.action] ?? event.action}
                                        </td>
                                        <td className="px-4 py-2.5">{event.entity_type}</td>
                                        <td className="px-4 py-2.5 text-muted">{event.entity_id}</td>
                                        <td className="px-4 py-2.5 text-muted">
                                            {Object.keys(event.metadata ?? {}).length > 0
                                                ? JSON.stringify(event.metadata)
                                                : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <Pagination links={events.links} />
            </Card>
        </AppLayout>
    );
}

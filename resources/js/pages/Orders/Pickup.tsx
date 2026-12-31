import { Link } from '@inertiajs/react';

import { Icon } from '@/components/icons';
import { Button, Card, CardHeader, EmptyState, cn, formatDateTime, formatRupiah, orderCode } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { servicesText } from '@/lib/services';
import { sendStatus } from '@/lib/whatsapp';
import type { CustomerNames, ExtraSummaries, Order } from '@/types';

type Props = {
    rows: { order: Order; days: number; reminded_at: string | null }[];
    names: CustomerNames;
    extras: ExtraSummaries;
    branch_name: string;
    remind_after: number;
};

export default function OrdersPickup({ rows, names, extras, branch_name, remind_after }: Props) {
    const late = rows.filter((row) => row.days >= remind_after).length;

    return (
        <AppLayout title="Belum Diambil" description="Cucian siap yang masih menunggu pelanggannya">
            <Card>
                <CardHeader
                    title={`${rows.length} pesanan menunggu`}
                    description={
                        late > 0
                            ? `${late} sudah menunggu ${remind_after} hari atau lebih`
                            : `Belum ada yang menunggu ${remind_after} hari`
                    }
                />
                {rows.length === 0 ? (
                    <EmptyState title="Semua sudah diambil" description="Tidak ada cucian siap yang menunggu." />
                ) : (
                    <ul className="divide-y divide-border">
                        {rows.map(({ order, days, reminded_at }) => {
                            const customer = names[order.customer_id];
                            const remaining = order.amount - order.paid_amount;
                            return (
                                <li
                                    key={order.id}
                                    className="flex flex-col gap-3 px-4 py-3 text-[13px] sm:flex-row sm:items-center"
                                >
                                    <Link href={`/orders/${order.id}`} className="min-w-0 flex-1">
                                        <p className="text-[14px] font-semibold">
                                            {customer?.name ?? orderCode(order.id)}
                                        </p>
                                        <p className="text-muted">{servicesText(order, extras)}</p>
                                        <p className="mt-1">
                                            <span className={cn(days >= remind_after && 'font-medium text-warning')}>
                                                {days === 0 ? 'Siap hari ini' : `Menunggu ${days} hari`}
                                            </span>
                                            <span className="text-muted">
                                                {remaining > 0 ? `, sisa ${formatRupiah(remaining)}` : ', lunas'}
                                            </span>
                                        </p>
                                    </Link>
                                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                                        {customer && (
                                            <Button
                                                variant="secondary"
                                                aria-label={`Ingatkan ${customer.name}`}
                                                onClick={() => sendStatus(order, customer, branch_name)}
                                            >
                                                <Icon name="chat" className="size-4" />
                                                Ingatkan
                                            </Button>
                                        )}
                                        <span className="text-[12px] text-muted">
                                            {reminded_at
                                                ? `Terakhir ${formatDateTime(reminded_at)}`
                                                : 'Belum diingatkan'}
                                        </span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Card>
        </AppLayout>
    );
}

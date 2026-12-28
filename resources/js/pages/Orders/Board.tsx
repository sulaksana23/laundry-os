import { Link, router } from '@inertiajs/react';
import { useState } from 'react';

import { Button, cn, formatDate, formatQty, formatRupiah, orderCode, orderStatusLabels } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { CustomerNames, Order, OrderStatus } from '@/types';

type Props = { orders: Order[]; names: CustomerNames; today: string };

const stages: { status: OrderStatus; action: string }[] = [
    { status: 'received', action: 'Mulai Cuci' },
    { status: 'washing', action: 'Keringkan' },
    { status: 'drying', action: 'Setrika' },
    { status: 'ironing', action: 'Tandai Siap' },
    { status: 'ready', action: 'Sudah Diambil' },
];

export default function OrdersBoard({ orders, names, today }: Props) {
    const [moving, setMoving] = useState<string | null>(null);
    const [stage, setStage] = useState<OrderStatus>(
        () => stages.find(({ status }) => orders.some((order) => order.status === status))?.status ?? 'received',
    );

    function advance(id: string) {
        setMoving(id);
        router.post(`/orders/${id}/status`, {}, { preserveScroll: true, onFinish: () => setMoving(null) });
    }

    const count = (status: OrderStatus) => orders.filter((order) => order.status === status).length;

    return (
        <AppLayout
            title="Papan Produksi"
            description="Pesanan yang belum diserahkan, terurut dari yang paling mendesak"
        >
            <div className="mb-4 flex gap-2 overflow-x-auto lg:hidden" role="group" aria-label="Pilih tahap">
                {stages.map(({ status }) => (
                    <button
                        key={status}
                        type="button"
                        aria-pressed={stage === status}
                        onClick={() => setStage(status)}
                        className={cn(
                            'h-9 shrink-0 rounded-full px-3.5 text-[13px] font-medium',
                            stage === status
                                ? 'bg-accent text-accent-foreground'
                                : 'border border-border bg-surface text-muted',
                        )}
                    >
                        {orderStatusLabels[status]} {count(status)}
                    </button>
                ))}
            </div>

            <div className="grid items-start gap-3 lg:grid-cols-5">
                {stages.map(({ status, action }) => (
                    <section
                        key={status}
                        aria-label={orderStatusLabels[status]}
                        className={cn(
                            'min-w-0 rounded-2xl lg:block lg:bg-surface-hover lg:p-2',
                            stage !== status && 'hidden',
                        )}
                    >
                        <h2 className="hidden items-center justify-between px-2 pt-1 pb-3 text-[13px] font-semibold lg:flex">
                            {orderStatusLabels[status]}
                            <span className="text-muted tabular-nums">{count(status)}</span>
                        </h2>
                        <ul className="flex flex-col gap-2">
                            {orders
                                .filter((order) => order.status === status)
                                .map((order) => {
                                    const remaining = order.amount - order.paid_amount;
                                    return (
                                        <li
                                            key={order.id}
                                            className="rounded-xl border border-border bg-surface p-3 text-[13px] shadow-sm"
                                        >
                                            <Link href={`/orders/${order.id}`} className="block">
                                                <p className="truncate text-[14px] font-semibold">
                                                    {names[order.customer_id]?.name ?? 'Pelanggan'}
                                                </p>
                                                <p className="truncate text-[12px] text-muted">{orderCode(order.id)}</p>
                                                <p className="mt-2">
                                                    {order.service_name_snapshot}, {formatQty(order.quantity)}{' '}
                                                    {order.unit}
                                                </p>
                                                <p
                                                    className={cn(
                                                        'mt-0.5 text-[12px]',
                                                        order.due_at < today
                                                            ? 'font-medium text-danger'
                                                            : order.due_at === today
                                                              ? 'font-medium text-warning'
                                                              : 'text-muted',
                                                    )}
                                                >
                                                    {order.due_at < today
                                                        ? `Terlambat, ${formatDate(order.due_at)}`
                                                        : order.due_at === today
                                                          ? 'Selesai hari ini'
                                                          : `Selesai ${formatDate(order.due_at)}`}
                                                </p>
                                                {remaining > 0 && (
                                                    <p className="mt-0.5 text-[12px] text-muted">
                                                        Sisa bayar {formatRupiah(remaining)}
                                                    </p>
                                                )}
                                            </Link>
                                            <Button
                                                variant="secondary"
                                                className="mt-3 w-full"
                                                loading={moving === order.id}
                                                disabled={moving !== null}
                                                onClick={() => advance(order.id)}
                                            >
                                                {action}
                                            </Button>
                                        </li>
                                    );
                                })}
                        </ul>
                        {count(status) === 0 && (
                            <p className="px-2 py-6 text-center text-[12px] text-muted">Tidak ada pesanan.</p>
                        )}
                    </section>
                ))}
            </div>
        </AppLayout>
    );
}

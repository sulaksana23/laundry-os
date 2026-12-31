import { Link } from '@inertiajs/react';

import {
    OrderStatusBadge,
    PaymentStatusBadge,
    cn,
    formatDate,
    formatQty,
    formatRupiah,
    orderCode,
    paymentStatus,
} from '@/components/ui';
import { servicesText } from '@/lib/services';
import type { CustomerNames, ExtraSummaries, Order } from '@/types';

const isLate = (order: Order, today?: string) =>
    !!today && order.due_at < today && order.status !== 'completed' && order.status !== 'cancelled';

function DueDate({ order, today }: { order: Order; today?: string }) {
    const late = isLate(order, today);
    return (
        <span className={cn('whitespace-nowrap', late ? 'font-medium text-danger' : 'text-muted')}>
            {formatDate(order.due_at)}
            {late && ' (terlambat)'}
        </span>
    );
}

/** Daftar pesanan: tabel di layar lebar, kartu di ponsel. */
export default function OrderList({
    orders,
    names,
    extras,
    today,
    compact,
}: {
    orders: Order[];
    names?: CustomerNames;
    extras?: ExtraSummaries;
    today?: string;
    /** Selalu kartu, untuk kolom sempit. */
    compact?: boolean;
}) {
    return (
        <>
            <ul className={cn('divide-y divide-border', !compact && 'lg:hidden')}>
                {orders.map((order) => (
                    <li key={order.id}>
                        <Link href={`/orders/${order.id}`} className="block px-4 py-3 hover:bg-surface-hover">
                            <div className="flex items-center justify-between gap-3">
                                <span className="truncate text-[14px] font-semibold">
                                    {names?.[order.customer_id]?.name ?? orderCode(order.id)}
                                </span>
                                <OrderStatusBadge status={order.status} />
                            </div>
                            <p className="mt-0.5 truncate text-[13px] text-muted">{servicesText(order, extras)}</p>
                            <div className="mt-2 flex items-center justify-between gap-3 text-[13px]">
                                <DueDate order={order} today={today} />
                                <span className="font-semibold tabular-nums">{formatRupiah(order.amount)}</span>
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>

            <div className={cn('hidden overflow-x-auto', !compact && 'lg:block')}>
                <table className="w-full text-[13px]">
                    <thead className="bg-surface-raised text-left text-[12px] text-muted">
                        <tr>
                            <th className="px-4 py-2.5 font-medium">Pesanan</th>
                            {names && <th className="px-4 py-2.5 font-medium">Pelanggan</th>}
                            <th className="px-4 py-2.5 font-medium">Layanan</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 font-medium">Pembayaran</th>
                            <th className="px-4 py-2.5 text-right font-medium">Total</th>
                            <th className="px-4 py-2.5 font-medium">Jatuh tempo</th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map((order) => (
                            <tr key={order.id} className="border-t border-border hover:bg-surface-hover">
                                <td className="px-4 py-3">
                                    <Link
                                        href={`/orders/${order.id}`}
                                        title={order.id}
                                        className="font-medium whitespace-nowrap text-accent hover:underline"
                                    >
                                        {orderCode(order.id)}
                                    </Link>
                                </td>
                                {names && (
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{names[order.customer_id]?.name ?? '—'}</p>
                                        <p className="text-[12px] text-muted tabular-nums">
                                            {names[order.customer_id]?.phone}
                                        </p>
                                    </td>
                                )}
                                <td className="px-4 py-3">
                                    <p>{order.service_name_snapshot}</p>
                                    <p className="text-[12px] text-muted tabular-nums">
                                        {formatQty(order.quantity)} {order.unit}
                                    </p>
                                    {extras?.[order.id]?.map((extra, index) => (
                                        <p key={index} className="text-[12px] text-muted">
                                            + {extra.name}, {formatQty(extra.quantity)} {extra.unit}
                                        </p>
                                    ))}
                                </td>
                                <td className="px-4 py-3">
                                    <OrderStatusBadge status={order.status} />
                                </td>
                                <td className="px-4 py-3">
                                    <PaymentStatusBadge status={paymentStatus(order)} />
                                </td>
                                <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                                    {formatRupiah(order.amount)}
                                </td>
                                <td className="px-4 py-3">
                                    <DueDate order={order} today={today} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}

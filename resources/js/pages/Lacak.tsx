import { Form } from '@inertiajs/react';

import {
    Button,
    EmptyState,
    Field,
    OrderStatusBadge,
    cn,
    formatDate,
    formatDateTime,
    inputClass,
    orderStatusLabels,
} from '@/components/ui';
import AuthLayout from '@/layouts/AuthLayout';
import type { OrderStatus } from '@/types';

type Props = {
    order: {
        id: string;
        status: OrderStatus;
        service: string;
        due_at: string;
        branch: string | null;
        steps: { status: OrderStatus; at: string }[];
    } | null;
    searched?: string;
};

const flow: OrderStatus[] = ['received', 'washing', 'drying', 'ironing', 'ready', 'completed'];

export default function Lacak({ order, searched }: Props) {
    const current = order ? flow.indexOf(order.status) : -1;

    return (
        <AuthLayout
            title="Lacak pesanan"
            heading="Lacak Pesanan"
            description="Masukkan nomor pesanan yang tertulis di nota"
        >
            <Form action="/lacak" method="post" className="flex flex-col gap-3">
                {({ errors, processing }) => (
                    <>
                        <Field label="Nomor pesanan" name="order_id" error={errors.order_id}>
                            <input
                                id="order_id"
                                name="order_id"
                                defaultValue={searched ?? ''}
                                placeholder="ORD-…"
                                autoCapitalize="characters"
                                required
                                className={inputClass}
                            />
                        </Field>
                        <Button type="submit" loading={processing}>
                            Lacak
                        </Button>
                    </>
                )}
            </Form>

            {searched && !order && (
                <EmptyState title="Pesanan tidak ditemukan" description="Periksa kembali nomor pada nota." />
            )}

            {order && (
                <section className="mt-5 border-t border-border pt-5" aria-label="Status pesanan">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-[14px] font-semibold break-all">{order.id}</p>
                            <p className="text-[13px] text-muted">{order.service}</p>
                            {order.branch && <p className="text-[13px] text-muted">{order.branch}</p>}
                        </div>
                        <OrderStatusBadge status={order.status} />
                    </div>
                    {order.status !== 'cancelled' && (
                        <>
                            {order.status !== 'completed' && (
                                <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[13px] text-accent">
                                    {order.status === 'ready'
                                        ? 'Cucian sudah bisa diambil.'
                                        : `Perkiraan selesai ${formatDate(order.due_at)}`}
                                </p>
                            )}
                            <ol className="mt-4">
                                {flow.map((status, index) => {
                                    const at = order.steps.findLast((step) => step.status === status)?.at;
                                    const done = index <= current;
                                    return (
                                        <li key={status} className="relative flex gap-3 pb-4 last:pb-0">
                                            {index < flow.length - 1 && (
                                                <span
                                                    className={cn(
                                                        'absolute top-3 left-[5px] h-full w-0.5',
                                                        index < current ? 'bg-accent' : 'bg-border',
                                                    )}
                                                />
                                            )}
                                            <span
                                                className={cn(
                                                    'relative mt-1 size-3 shrink-0 rounded-full border-2',
                                                    done ? 'border-accent bg-accent' : 'border-border bg-surface',
                                                )}
                                            />
                                            <span className="flex flex-1 flex-wrap justify-between gap-x-3 text-[13px]">
                                                <span
                                                    className={cn(
                                                        index === current && 'font-semibold',
                                                        !done && 'text-muted',
                                                    )}
                                                >
                                                    {orderStatusLabels[status]}
                                                </span>
                                                {done && at && (
                                                    <span className="text-[12px] text-muted">{formatDateTime(at)}</span>
                                                )}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </>
                    )}
                </section>
            )}
        </AuthLayout>
    );
}

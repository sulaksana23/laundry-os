import { Form, Link, router } from '@inertiajs/react';

import { Icon } from '@/components/icons';
import {
    Button,
    ButtonLink,
    Card,
    CardHeader,
    Field,
    MethodSelect,
    OrderStatusBadge,
    PaymentStatusBadge,
    cn,
    formatDate,
    formatDateTime,
    formatQty,
    formatRupiah,
    inputClass,
    orderCode,
    orderStatusLabels,
    paymentMethodLabels,
    paymentStatus,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import { sendStatus } from '@/lib/whatsapp';
import type {
    Customer,
    Order,
    OrderExtra,
    OrderStatus,
    OrderStatusHistoryEntry,
    Payment,
    Refund,
    Service,
} from '@/types';

type Props = {
    order: Order;
    extras: OrderExtra[];
    services: Service[];
    history: OrderStatusHistoryEntry[];
    payments: Payment[];
    refunds: Refund[];
    customer: Customer | null;
    branch_name: string | null;
    destinations: { id: string; name: string }[];
    is_owner: boolean;
};

const flow: OrderStatus[] = ['received', 'washing', 'drying', 'ironing', 'ready', 'completed'];

function Row({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
    return (
        <div
            className={cn(
                'flex justify-between gap-3',
                strong && 'border-t border-border pt-2.5 text-[15px] font-bold',
            )}
        >
            <dt className={strong ? undefined : 'text-muted'}>{label}</dt>
            <dd className="text-right tabular-nums">{children}</dd>
        </div>
    );
}

function Fold({ title, danger, children }: { title: string; danger?: boolean; children: React.ReactNode }) {
    return (
        <details className="group border-t border-border">
            <summary
                className={cn(
                    'flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] font-medium',
                    danger && 'text-danger',
                )}
            >
                {title}
                <Icon name="chevronRight" className="size-4 transition-transform group-open:rotate-90" />
            </summary>
            <div className="px-4 pb-4">{children}</div>
        </details>
    );
}

export default function OrderShow(props: Props) {
    const { order, extras, services, history, payments, refunds, customer, branch_name, destinations, is_owner } =
        props;
    const { isDesk } = useRole();
    const remaining = order.amount - order.paid_amount;
    const refundable = order.paid_amount - refunds.reduce((sum, refund) => sum + refund.amount, 0);
    const open = order.status !== 'completed' && order.status !== 'cancelled';
    const step = flow.indexOf(order.status);
    const next = open ? flow[step + 1] : undefined;

    return (
        <AppLayout
            title={`Pesanan ${orderCode(order.id)}`}
            heading={customer?.name ?? orderCode(order.id)}
            description={orderCode(order.id)}
            actions={
                <div className="flex flex-wrap gap-2">
                    {customer && isDesk && (
                        <Button variant="secondary" onClick={() => sendStatus(order, customer, branch_name)}>
                            <Icon name="chat" className="size-4" />
                            WhatsApp
                        </Button>
                    )}
                    <ButtonLink href={`/orders/${order.id}/print`} variant="secondary">
                        <Icon name="printer" className="size-4" />
                        Nota
                    </ButtonLink>
                </div>
            }
        >
            {order.status !== 'cancelled' && (
                <Card className="mb-4">
                    <ol className="grid grid-cols-6 gap-1 p-4">
                        {flow.map((status, index) => (
                            <li key={status} aria-current={index === step ? 'step' : undefined} className="min-w-0">
                                <span
                                    className={cn(
                                        'block h-1.5 rounded-full',
                                        index <= step ? 'bg-accent' : 'bg-surface-hover',
                                    )}
                                />
                                <span
                                    className={cn(
                                        'mt-2 block text-[12px]',
                                        index === step ? 'font-semibold text-accent' : 'max-sm:hidden text-muted',
                                    )}
                                >
                                    {orderStatusLabels[status]}
                                </span>
                            </li>
                        ))}
                    </ol>
                </Card>
            )}

            <div className="grid items-start gap-4 lg:grid-cols-3">
                <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                    <Card>
                        <CardHeader title="Rincian" actions={<OrderStatusBadge status={order.status} />} />
                        <dl className="flex flex-col gap-2.5 p-4 text-[13px]">
                            <Row label="Layanan">{order.service_name_snapshot}</Row>
                            <Row
                                label={`${formatQty(order.quantity)} ${order.unit} × ${formatRupiah(order.unit_price_snapshot)}`}
                            >
                                {formatRupiah(Number(order.quantity) * order.unit_price_snapshot)}
                            </Row>
                            {extras.map((extra) => (
                                <Row
                                    key={extra.id}
                                    label={`${extra.service_name_snapshot}, ${formatQty(extra.quantity)} ${extra.unit} × ${formatRupiah(extra.unit_price_snapshot)}`}
                                >
                                    {formatRupiah(extra.amount)}
                                    {isDesk && order.status === 'received' && (
                                        <button
                                            type="button"
                                            aria-label={`Hapus ${extra.service_name_snapshot}`}
                                            onClick={() =>
                                                window.confirm(`Hapus ${extra.service_name_snapshot} dari pesanan?`) &&
                                                router.post(
                                                    `/orders/${order.id}/extras/${extra.id}/delete`,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className="ml-3 font-medium text-danger hover:underline"
                                        >
                                            Hapus
                                        </button>
                                    )}
                                </Row>
                            ))}
                            {order.express_fee > 0 && <Row label="Express">{formatRupiah(order.express_fee)}</Row>}
                            {order.delivery_fee > 0 && <Row label="Antar">{formatRupiah(order.delivery_fee)}</Row>}
                            {order.discount_amount > 0 && (
                                <Row label="Diskon">-{formatRupiah(order.discount_amount)}</Row>
                            )}
                            <Row label="Total" strong>
                                {formatRupiah(order.amount)}
                            </Row>
                        </dl>
                        {order.internal_note && (
                            <div className="border-t border-border bg-surface-raised px-4 py-3 text-[13px]">
                                <p className="text-[12px] text-muted">Catatan internal</p>
                                <p>{order.internal_note}</p>
                            </div>
                        )}
                    </Card>

                    <Card>
                        <CardHeader title="Pelanggan & Jadwal" />
                        <dl className="flex flex-col gap-2.5 p-4 text-[13px]">
                            {customer && (
                                <>
                                    <Row label="Nama">
                                        {isDesk ? (
                                            <Link
                                                href={`/customers/${customer.id}`}
                                                className="font-medium text-accent hover:underline"
                                            >
                                                {customer.name}
                                            </Link>
                                        ) : (
                                            customer.name
                                        )}
                                    </Row>
                                    <Row label="Telepon">{customer.phone}</Row>
                                </>
                            )}
                            <Row label="Diterima">{formatDateTime(order.received_at)}</Row>
                            <Row label="Jatuh tempo">{formatDate(order.due_at)}</Row>
                            {branch_name && <Row label="Cabang">{branch_name}</Row>}
                        </dl>
                        {isDesk && (
                            <Link
                                href={`/orders/${order.id}/notifications`}
                                className="block border-t border-border px-4 py-3 text-[13px] font-medium text-accent hover:bg-surface-hover"
                            >
                                Riwayat pesan ke pelanggan
                            </Link>
                        )}
                    </Card>

                    <Card>
                        <CardHeader title="Riwayat Status" />
                        {history.length === 0 ? (
                            <p className="p-4 text-[13px] text-muted">Belum ada riwayat.</p>
                        ) : (
                            <ul className="divide-y divide-border text-[13px]">
                                {history.map((entry) => (
                                    <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                        <span className="font-medium">{orderStatusLabels[entry.next_status]}</span>
                                        <span className="text-muted">{formatDateTime(entry.changed_at)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>

                <div className="flex min-w-0 flex-col gap-4">
                    {open && (
                        <Card>
                            <div className="p-4">
                                <Form
                                    action={`/orders/${order.id}/status`}
                                    method="post"
                                    options={{ preserveScroll: true }}
                                >
                                    {({ processing }) => (
                                        <Button type="submit" loading={processing} className="h-11 w-full text-[14px]">
                                            {next === 'completed'
                                                ? 'Serahkan ke Pelanggan'
                                                : `Lanjut: ${next ? orderStatusLabels[next] : ''}`}
                                        </Button>
                                    )}
                                </Form>
                                {next === 'completed' && remaining > 0 && (
                                    <p className="mt-2 text-[12px] text-warning">
                                        Masih ada sisa pembayaran {formatRupiah(remaining)}.
                                    </p>
                                )}
                            </div>
                            {isDesk && (
                                <Fold title="Ubah Pesanan">
                                    <Form
                                        key={`${order.amount}-${order.due_at}-${order.internal_note}`}
                                        action={`/orders/${order.id}`}
                                        method="post"
                                        options={{ preserveScroll: true }}
                                        className="flex flex-col gap-3"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <Field
                                                        label={`Jumlah (${order.unit})`}
                                                        name="quantity"
                                                        error={errors.quantity}
                                                        hint={
                                                            order.status === 'received'
                                                                ? undefined
                                                                : 'Terkunci setelah cucian diproses.'
                                                        }
                                                    >
                                                        <input
                                                            id="quantity"
                                                            name="quantity"
                                                            type="number"
                                                            step={order.unit === 'kg' ? '0.001' : '1'}
                                                            min={order.unit === 'kg' ? '0.001' : '1'}
                                                            required
                                                            readOnly={order.status !== 'received'}
                                                            defaultValue={Number(order.quantity)}
                                                            className={cn(inputClass, 'read-only:bg-surface-hover')}
                                                        />
                                                    </Field>
                                                    <Field label="Tanggal selesai" name="due_at" error={errors.due_at}>
                                                        <input
                                                            id="due_at"
                                                            name="due_at"
                                                            type="date"
                                                            required
                                                            defaultValue={order.due_at}
                                                            className={inputClass}
                                                        />
                                                    </Field>
                                                </div>
                                                <div className="grid grid-cols-3 gap-3">
                                                    {(
                                                        [
                                                            ['express_fee', 'Express'],
                                                            ['delivery_fee', 'Antar'],
                                                            ['discount_amount', 'Diskon'],
                                                        ] as const
                                                    ).map(([name, label]) => (
                                                        <Field
                                                            key={name}
                                                            label={label}
                                                            name={name}
                                                            error={errors[name]}
                                                        >
                                                            <input
                                                                id={name}
                                                                name={name}
                                                                type="number"
                                                                min="0"
                                                                required
                                                                defaultValue={order[name]}
                                                                className={inputClass}
                                                            />
                                                        </Field>
                                                    ))}
                                                </div>
                                                <Field
                                                    label="Catatan internal"
                                                    name="internal_note"
                                                    error={errors.internal_note}
                                                >
                                                    <textarea
                                                        id="internal_note"
                                                        name="internal_note"
                                                        rows={2}
                                                        maxLength={500}
                                                        defaultValue={order.internal_note}
                                                        className={`${inputClass} h-auto py-2`}
                                                    />
                                                </Field>
                                                <Button type="submit" variant="secondary" loading={processing}>
                                                    Simpan Perubahan
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </Fold>
                            )}
                            {isDesk && order.status === 'received' && services.length > 0 && extras.length < 10 && (
                                <Fold title="Tambah Layanan Lain">
                                    <Form
                                        key={extras.length}
                                        action={`/orders/${order.id}/extras`}
                                        method="post"
                                        options={{ preserveScroll: true }}
                                        className="flex flex-col gap-3"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <Field
                                                    label="Layanan"
                                                    name="extra_service"
                                                    error={errors.service_id ?? errors.extras}
                                                >
                                                    <select
                                                        id="extra_service"
                                                        name="service_id"
                                                        required
                                                        className={inputClass}
                                                    >
                                                        {services.map((service) => (
                                                            <option key={service.id} value={service.id}>
                                                                {service.name}, {formatRupiah(service.price_per_unit)}/
                                                                {service.unit}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>
                                                <Field label="Jumlah" name="extra_quantity" error={errors.quantity}>
                                                    <input
                                                        id="extra_quantity"
                                                        name="quantity"
                                                        type="number"
                                                        step="0.001"
                                                        min="0.001"
                                                        required
                                                        className={inputClass}
                                                    />
                                                </Field>
                                                <Button type="submit" variant="secondary" loading={processing}>
                                                    Tambahkan
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </Fold>
                            )}
                            {isDesk && destinations.length > 0 && (
                                <Fold title="Pindahkan ke Cabang Lain">
                                    <Form
                                        action={`/orders/${order.id}/transfer`}
                                        method="post"
                                        className="flex flex-col gap-3"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <Field
                                                    label="Cabang tujuan"
                                                    name="to_branch_id"
                                                    error={errors.to_branch_id}
                                                >
                                                    <select
                                                        id="to_branch_id"
                                                        name="to_branch_id"
                                                        className={inputClass}
                                                    >
                                                        {destinations.map((branch) => (
                                                            <option key={branch.id} value={branch.id}>
                                                                {branch.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>
                                                <Field label="Catatan" name="note" error={errors.note}>
                                                    <input id="note" name="note" className={inputClass} />
                                                </Field>
                                                <Button type="submit" variant="secondary" loading={processing}>
                                                    Pindahkan Pesanan
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </Fold>
                            )}
                            {is_owner && (
                                <Fold title="Batalkan Pesanan" danger>
                                    <Form
                                        action={`/orders/${order.id}/cancel`}
                                        method="post"
                                        className="flex flex-col gap-3"
                                    >
                                        {({ errors, processing }) => (
                                            <>
                                                <Field
                                                    label="Alasan pembatalan"
                                                    name="reason"
                                                    error={errors.reason}
                                                    hint="Pembatalan tidak bisa diurungkan."
                                                >
                                                    <input
                                                        id="reason"
                                                        name="reason"
                                                        required
                                                        minLength={3}
                                                        maxLength={300}
                                                        className={inputClass}
                                                    />
                                                </Field>
                                                <Button type="submit" variant="danger" loading={processing}>
                                                    Batalkan Pesanan
                                                </Button>
                                            </>
                                        )}
                                    </Form>
                                </Fold>
                            )}
                        </Card>
                    )}

                    <Card>
                        <CardHeader title="Pembayaran" actions={<PaymentStatusBadge status={paymentStatus(order)} />} />
                        <dl className="flex flex-col gap-2.5 p-4 text-[13px]">
                            <Row label="Dibayar">{formatRupiah(order.paid_amount)}</Row>
                            {order.status !== 'cancelled' && (
                                <Row label="Sisa" strong>
                                    {formatRupiah(remaining)}
                                </Row>
                            )}
                        </dl>
                        {isDesk && order.status !== 'cancelled' && remaining > 0 && (
                            <Form
                                key={remaining}
                                action={`/orders/${order.id}/payments`}
                                method="post"
                                options={{ preserveScroll: true }}
                                className="flex flex-col gap-3 border-t border-border p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field label="Nominal (Rp)" name="amount" error={errors.amount}>
                                            <input
                                                id="amount"
                                                name="amount"
                                                type="number"
                                                min={1}
                                                max={remaining}
                                                defaultValue={remaining}
                                                className={inputClass}
                                                required
                                            />
                                        </Field>
                                        <Field label="Metode" name="method" error={errors.method}>
                                            <MethodSelect />
                                        </Field>
                                        <Button type="submit" variant="secondary" loading={processing}>
                                            Catat Pembayaran
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}
                        {(payments.length > 0 || refunds.length > 0) && (
                            <ul className="divide-y divide-border border-t border-border text-[13px]">
                                {payments.map((payment) => (
                                    <li key={payment.id} className="flex justify-between gap-3 px-4 py-3">
                                        <span>
                                            {paymentMethodLabels[payment.method]}
                                            <span className="block text-[12px] text-muted">
                                                {formatDateTime(payment.received_at)}
                                            </span>
                                        </span>
                                        <span className="font-medium tabular-nums">{formatRupiah(payment.amount)}</span>
                                    </li>
                                ))}
                                {refunds.map((refund) => (
                                    <li key={refund.id} className="flex justify-between gap-3 px-4 py-3">
                                        <span>
                                            Refund {paymentMethodLabels[refund.method]}
                                            <span className="block text-[12px] text-muted">{refund.reason}</span>
                                        </span>
                                        <span className="font-medium text-danger tabular-nums">
                                            -{formatRupiah(refund.amount)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    {is_owner && order.status === 'cancelled' && refundable > 0 && (
                        <Card>
                            <CardHeader
                                title="Kembalikan Uang"
                                description={`Belum dikembalikan ${formatRupiah(refundable)}`}
                            />
                            <Form
                                key={refundable}
                                action={`/orders/${order.id}/refunds`}
                                method="post"
                                options={{ preserveScroll: true }}
                                className="flex flex-col gap-3 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field label="Nominal (Rp)" name="refund_amount" error={errors.amount}>
                                            <input
                                                id="refund_amount"
                                                name="amount"
                                                type="number"
                                                min={1}
                                                max={refundable}
                                                defaultValue={refundable}
                                                required
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Metode" name="refund_method" error={errors.method}>
                                            <MethodSelect id="refund_method" />
                                        </Field>
                                        <Field label="Alasan" name="refund_reason" error={errors.reason}>
                                            <input
                                                id="refund_reason"
                                                name="reason"
                                                required
                                                minLength={3}
                                                maxLength={300}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Button type="submit" loading={processing}>
                                            Catat Refund
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}

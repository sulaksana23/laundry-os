import { Head, Link } from '@inertiajs/react';

import { Button, formatDate, formatDateTime, formatQty, formatRupiah, paymentMethodLabels } from '@/components/ui';
import type { Branch, Customer, Order, OrderExtra, Payment } from '@/types';

type Props = {
    order: Order;
    extras: OrderExtra[];
    branch: Branch;
    customer: Customer | null;
    payments: Payment[];
    /** SVG buatan server; kosong bila aplikasi belum punya alamat yang bisa dibuka pelanggan. */
    qr: string | null;
};

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
    return (
        <div className={`flex justify-between gap-3 ${bold ? 'text-[14px] font-bold' : ''}`}>
            <span>{label}</span>
            <span className="text-right tabular-nums">{value}</span>
        </div>
    );
}

const rule = 'my-2 border-t border-dashed border-black';

/** Nota 80 mm. Selalu hitam di atas putih, apa pun temanya. */
export default function OrderPrint({ order, extras, branch, customer, payments, qr }: Props) {
    const remaining = order.amount - order.paid_amount;

    return (
        <>
            <Head title={`Nota ${order.id}`} />
            <div className="mx-auto flex max-w-[80mm] flex-col gap-4 py-6 print:mx-0 print:max-w-[72mm] print:py-0">
                <div className="flex justify-between gap-2 print:hidden">
                    <Link
                        href={`/orders/${order.id}`}
                        className="inline-flex h-9 items-center text-[13px] text-muted hover:text-foreground"
                    >
                        ← Kembali
                    </Link>
                    <Button onClick={() => window.print()}>Cetak Nota</Button>
                </div>
                <article className="bg-white p-4 text-[12px] leading-snug text-black shadow-lg print:p-0 print:shadow-none">
                    <header className="text-center">
                        <h1 className="text-[16px] font-bold">{branch.name}</h1>
                        {branch.address && <p>{branch.address}</p>}
                        {branch.phone && <p>{branch.phone}</p>}
                    </header>
                    <div className={rule} />
                    <p className="font-bold break-all">{order.id}</p>
                    <Line label="Diterima" value={formatDateTime(order.received_at)} />
                    <Line label="Selesai" value={formatDate(order.due_at)} />
                    {customer && <Line label="Pelanggan" value={customer.name} />}
                    <div className={rule} />
                    <p>{order.service_name_snapshot}</p>
                    <Line
                        label={`${formatQty(order.quantity)} ${order.unit} × ${formatRupiah(order.unit_price_snapshot)}`}
                        value={formatRupiah(Number(order.quantity) * order.unit_price_snapshot)}
                    />
                    {extras.map((extra) => (
                        <div key={extra.id}>
                            <p>{extra.service_name_snapshot}</p>
                            <Line
                                label={`${formatQty(extra.quantity)} ${extra.unit} × ${formatRupiah(extra.unit_price_snapshot)}`}
                                value={formatRupiah(extra.amount)}
                            />
                        </div>
                    ))}
                    {order.express_fee > 0 && <Line label="Express" value={formatRupiah(order.express_fee)} />}
                    {order.delivery_fee > 0 && <Line label="Antar" value={formatRupiah(order.delivery_fee)} />}
                    {order.discount_amount > 0 && (
                        <Line label="Diskon" value={`-${formatRupiah(order.discount_amount)}`} />
                    )}
                    <div className={rule} />
                    <Line label="Total" value={formatRupiah(order.amount)} bold />
                    {payments.map((payment) => (
                        <Line
                            key={payment.id}
                            label={`Bayar ${paymentMethodLabels[payment.method]}`}
                            value={formatRupiah(payment.amount)}
                        />
                    ))}
                    {order.status === 'cancelled' ? (
                        <p className="mt-1 text-center text-[14px] font-bold">DIBATALKAN</p>
                    ) : (
                        <Line label={remaining > 0 ? 'Sisa' : 'Lunas'} value={formatRupiah(remaining)} bold />
                    )}
                    <div className={rule} />
                    <p className="text-center">Tunjukkan nota ini saat mengambil cucian. Terima kasih.</p>
                    {qr && (
                        <div className="mt-2 text-center">
                            <div
                                className="mx-auto size-[30mm] [&>svg]:size-full"
                                dangerouslySetInnerHTML={{ __html: qr.replace(/^<\?xml[^>]*\?>/, '') }}
                            />
                            <p>Pindai untuk cek status cucian</p>
                        </div>
                    )}
                </article>
            </div>
        </>
    );
}

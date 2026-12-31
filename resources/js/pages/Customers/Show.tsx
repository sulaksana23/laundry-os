import { Form, Link } from '@inertiajs/react';

import OrderList from '@/components/OrderList';
import {
    Button,
    ButtonLink,
    Card,
    CardHeader,
    EmptyState,
    Field,
    Stat,
    formatDate,
    formatRupiah,
    inputClass,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Customer, ExtraSummaries, Order } from '@/types';

type Props = {
    customer: Customer;
    orders: Order[];
    extras: ExtraSummaries;
    total_orders: number;
    total_spent: number;
    total_unpaid: number;
    last_order_at: string | null;
};

export default function CustomersShow({
    customer,
    orders,
    extras,
    total_orders,
    total_spent,
    total_unpaid,
    last_order_at,
}: Props) {
    return (
        <AppLayout
            title={customer.name}
            description={customer.phone}
            actions={
                <div className="flex items-center gap-4">
                    <Link href="/customers" className="text-[13px] text-muted hover:text-foreground">
                        ← Kembali
                    </Link>
                    <ButtonLink href={`/orders/new?pelanggan=${customer.id}`} variant="secondary">
                        Buat Pesanan
                    </ButtonLink>
                </div>
            }
        >
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                <Stat label="Total Pesanan" value={total_orders} />
                <Stat label="Nilai Transaksi" value={formatRupiah(total_spent)} />
                <Stat
                    label="Belum Dibayar"
                    value={formatRupiah(total_unpaid)}
                    tone={total_unpaid > 0 ? 'text-warning' : undefined}
                />
                <Stat
                    label="Pesanan Terakhir"
                    value={formatDate(last_order_at)}
                    hint={`Terdaftar ${formatDate(customer.created_at)}`}
                />
            </div>

            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:order-last">
                    <CardHeader title="Ubah Data" />
                    <Form
                        action={`/customers/${customer.id}`}
                        method="post"
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-3.5 p-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <Field label="Nama" name="name" error={errors.name}>
                                    <input
                                        id="name"
                                        name="name"
                                        required
                                        minLength={2}
                                        maxLength={120}
                                        defaultValue={customer.name}
                                        className={inputClass}
                                    />
                                </Field>
                                <Field label="Nomor telepon" name="phone" error={errors.phone}>
                                    <input
                                        id="phone"
                                        name="phone"
                                        type="tel"
                                        required
                                        minLength={8}
                                        maxLength={30}
                                        defaultValue={customer.phone}
                                        className={inputClass}
                                    />
                                </Field>
                                <Button type="submit" variant="secondary" loading={processing}>
                                    Simpan Perubahan
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>
                <Card className="lg:col-span-2">
                    <CardHeader title="Riwayat Pesanan" description={`${orders.length} pesanan`} />
                    {orders.length === 0 ? (
                        <EmptyState
                            title="Belum ada pesanan"
                            description="Pesanan pelanggan ini akan muncul di sini."
                        />
                    ) : (
                        <OrderList orders={orders} extras={extras} compact />
                    )}
                </Card>
            </div>
        </AppLayout>
    );
}

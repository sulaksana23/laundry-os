import { Link } from '@inertiajs/react';

import OrderList from '@/components/OrderList';
import { Card, CardHeader, EmptyState, Stat, formatDate, formatRupiah } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Customer, Order } from '@/types';

type Props = {
    customer: Customer;
    orders: Order[];
    total_orders: number;
    total_spent: number;
    last_order_at: string | null;
};

export default function CustomersShow({ customer, orders, total_orders, total_spent, last_order_at }: Props) {
    return (
        <AppLayout
            title={customer.name}
            description={customer.phone}
            actions={
                <Link href="/customers" className="text-[13px] text-muted hover:text-foreground">
                    ← Kembali
                </Link>
            }
        >
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                <Stat label="Total Pesanan" value={total_orders} />
                <Stat label="Nilai Transaksi" value={formatRupiah(total_spent)} />
                <Stat label="Pelanggan Sejak" value={formatDate(customer.created_at)} />
                <Stat label="Pesanan Terakhir" value={formatDate(last_order_at)} />
            </div>

            <Card>
                <CardHeader title="Riwayat Pesanan" description={`${orders.length} pesanan`} />
                {orders.length === 0 ? (
                    <EmptyState title="Belum ada pesanan" description="Pesanan pelanggan ini akan muncul di sini." />
                ) : (
                    <OrderList orders={orders} />
                )}
            </Card>
        </AppLayout>
    );
}

import { Link } from '@inertiajs/react';

import BarChart, { RankList } from '@/components/BarChart';
import OrderList from '@/components/OrderList';
import {
    ButtonLink,
    Card,
    CardHeader,
    EmptyState,
    Stat,
    cn,
    formatDate,
    formatQty,
    formatRupiah,
    orderStatusLabels,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import type { CustomerNames, ExtraSummaries, InventoryItem, Order, OrderStatus, Ranked } from '@/types';

type Props = {
    today: string;
    active_orders: number;
    today_orders: number;
    unpaid_orders: number;
    /** Kosong untuk operator. */
    receivable: number | null;
    uncollected: number;
    extras: ExtraSummaries;
    customers: number;
    pipeline: { status: OrderStatus; count: number }[];
    /** Omzet hanya dikirim ke pemilik. */
    chart: { date: string; total: number }[] | null;
    top_services: Ranked[] | null;
    due: Order[];
    due_count: number;
    recent: Order[];
    names: CustomerNames;
    low_stock: InventoryItem[];
};

const more = 'shrink-0 text-[13px] font-medium text-accent hover:underline';

export default function Dashboard(props: Props) {
    const { today, chart, pipeline, due, due_count, names, extras, uncollected, receivable, recent, low_stock } = props;
    const { isDesk } = useRole();
    const ready = pipeline.find((stage) => stage.status === 'ready')?.count ?? 0;

    return (
        <AppLayout title="Ringkasan" description={`Kondisi cabang, ${formatDate(today)}`}>
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                {chart ? (
                    <Stat
                        label="Uang Masuk Hari Ini"
                        value={formatRupiah(chart.at(-1)?.total ?? 0)}
                        hint={`Kemarin ${formatRupiah(chart.at(-2)?.total ?? 0)}`}
                    />
                ) : (
                    <Stat
                        label="Harus Selesai"
                        value={due_count}
                        hint="Jatuh tempo atau terlambat"
                        tone={due_count > 0 ? 'text-warning' : undefined}
                    />
                )}
                <Stat
                    label="Pesanan Aktif"
                    value={props.active_orders}
                    hint={`${props.today_orders} masuk hari ini`}
                    href="/orders/board"
                />
                <Stat
                    label="Siap Diambil"
                    value={ready}
                    hint={uncollected > 0 ? `${uncollected} menunggu 3 hari lebih` : 'Belum ada yang lama menunggu'}
                    href={isDesk ? '/orders/pickup' : '/orders?status=ready'}
                />
                {receivable === null ? (
                    <Stat label="Pelanggan" value={props.customers} hint="Terdaftar di cabang ini" />
                ) : (
                    <Stat
                        label="Belum Dibayar"
                        value={formatRupiah(receivable)}
                        hint={`Dari ${props.unpaid_orders} pesanan`}
                        tone={receivable > 0 ? 'text-warning' : undefined}
                        href="/orders?payment=unpaid"
                    />
                )}
            </div>

            <Card className="mb-4">
                <CardHeader
                    title="Tahap Produksi"
                    actions={
                        <Link href="/orders/board" className={more}>
                            Buka papan
                        </Link>
                    }
                />
                <ol className="grid grid-cols-5 divide-x divide-border">
                    {pipeline.map((stage) => (
                        <li key={stage.status}>
                            <Link
                                href={`/orders?status=${stage.status}`}
                                className="block px-1 py-4 text-center hover:bg-surface-hover"
                            >
                                <span
                                    className={cn(
                                        'block text-[20px] font-bold tabular-nums',
                                        stage.count === 0 && 'text-muted',
                                    )}
                                >
                                    {stage.count}
                                </span>
                                <span className="block text-[11px] text-muted sm:text-[12px]">
                                    {orderStatusLabels[stage.status]}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ol>
            </Card>

            {chart && (
                <div className="mb-4 grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader
                            title="Uang Masuk 14 Hari Terakhir"
                            description={`Jumlah ${formatRupiah(chart.reduce((sum, day) => sum + day.total, 0))}`}
                            actions={
                                <Link href="/reports" className={more}>
                                    Laporan
                                </Link>
                            }
                        />
                        <BarChart
                            title="Uang masuk per hari"
                            bars={chart.map((day) => ({
                                label: String(Number(day.date.slice(8))),
                                detail: formatDate(day.date),
                                value: day.total,
                            }))}
                        />
                    </Card>
                    <Card>
                        <CardHeader title="Layanan Terlaris" description="30 hari terakhir" />
                        <RankList rows={props.top_services ?? []} empty="Belum ada pesanan pada periode ini." />
                    </Card>
                </div>
            )}

            <div className="mb-4 grid gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader
                        title="Harus Selesai"
                        description={
                            due_count > 0 ? `${due_count} pesanan jatuh tempo atau terlambat` : 'Jatuh tempo hari ini'
                        }
                    />
                    {due.length === 0 ? (
                        <EmptyState
                            title="Semua tepat waktu"
                            description="Tidak ada pesanan yang jatuh tempo hari ini."
                        />
                    ) : (
                        <OrderList orders={due} names={names} extras={extras} today={today} compact />
                    )}
                </Card>
                <Card>
                    <CardHeader
                        title="Stok Menipis"
                        actions={
                            <Link href="/inventory" className={more}>
                                Persediaan
                            </Link>
                        }
                    />
                    {low_stock.length === 0 ? (
                        <EmptyState title="Stok aman" description="Semua bahan di atas batas minimum." />
                    ) : (
                        <ul className="divide-y divide-border text-[13px]">
                            {low_stock.map((item) => (
                                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <span className="font-medium">{item.name}</span>
                                    <span className="text-right tabular-nums">
                                        <span className="font-medium text-warning">
                                            {formatQty(item.quantity)} {item.unit}
                                        </span>
                                        <span className="block text-[12px] text-muted">
                                            minimum {formatQty(item.min_quantity)}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <Card>
                <CardHeader
                    title="Pesanan Terbaru"
                    actions={
                        <Link href="/orders" className={more}>
                            Lihat semua
                        </Link>
                    }
                />
                {recent.length === 0 ? (
                    <div className="pb-8 text-center">
                        <EmptyState title="Belum ada pesanan" description="Terima cucian pertama untuk memulai." />
                        {isDesk && <ButtonLink href="/orders/new">Buat Pesanan</ButtonLink>}
                    </div>
                ) : (
                    <OrderList orders={recent} names={names} extras={extras} today={today} />
                )}
            </Card>
        </AppLayout>
    );
}

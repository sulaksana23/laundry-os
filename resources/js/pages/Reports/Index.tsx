import { router } from '@inertiajs/react';
import { useState } from 'react';

import BarChart, { RankList } from '@/components/BarChart';
import { Icon } from '@/components/icons';
import {
    Button,
    Card,
    CardHeader,
    Stat,
    formatDate,
    formatRupiah,
    inputClass,
    paymentMethodLabels,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { PaymentMethod, Ranked } from '@/types';

type Props = {
    report: {
        from: string;
        to: string;
        order_count: number;
        gross: number;
        received: number;
        refunded: number;
        expense_total: number;
        net: number;
        previous_received: number;
        by_method: { method: PaymentMethod; total: number }[];
        chart: [string, number][];
        services: Ranked[];
        customers: Ranked[];
    };
    branch_rows: { id: string; name: string; income: number }[];
};

const month = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Label server: YYYY-MM-DD untuk harian, YYYY-MM untuk bulanan. */
function bar([label, value]: [string, number]) {
    return label.length === 7
        ? { label: label.slice(5), detail: month.format(new Date(`${label}-01T00:00:00Z`)), value }
        : { label: String(Number(label.slice(8))), detail: formatDate(label), value };
}

function Row({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
    return (
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-[13px] last:border-b-0">
            <span className="text-muted">{label}</span>
            <span className={`font-medium tabular-nums ${tone ?? ''}`}>{value}</span>
        </div>
    );
}

export default function ReportsIndex({ report, branch_rows }: Props) {
    const [from, setFrom] = useState(report.from);
    const [to, setTo] = useState(report.to);
    const { received, previous_received: previous, net } = report;
    const change = previous > 0 ? ((received - previous) / previous) * 100 : null;

    return (
        <AppLayout title="Laporan" description={`${formatDate(report.from)} sampai ${formatDate(report.to)}`}>
            <Card className="mb-4">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        router.get('/reports', { from, to }, { preserveState: true, replace: true });
                    }}
                    className="grid grid-cols-2 items-end gap-3 p-4 sm:flex"
                >
                    <div>
                        <label htmlFor="from" className="mb-1 block text-[12px] text-muted">
                            Dari
                        </label>
                        <input
                            id="from"
                            type="date"
                            required
                            value={from}
                            onChange={(event) => setFrom(event.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="to" className="mb-1 block text-[12px] text-muted">
                            Sampai
                        </label>
                        <input
                            id="to"
                            type="date"
                            required
                            value={to}
                            onChange={(event) => setTo(event.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <Button type="submit">Tampilkan</Button>
                    <a
                        href={`/reports/export?from=${report.from}&to=${report.to}`}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3.5 text-[13px] font-semibold hover:bg-surface-hover"
                    >
                        <Icon name="download" className="size-4" />
                        Ekspor CSV
                    </a>
                </form>
            </Card>

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                <Stat
                    label="Uang Masuk"
                    value={formatRupiah(received)}
                    hint={
                        change === null
                            ? 'Belum ada pembanding'
                            : `${change >= 0 ? 'Naik' : 'Turun'} ${Math.abs(change).toFixed(1).replace('.', ',')}% dari periode sebelumnya`
                    }
                />
                <Stat label="Pengeluaran" value={formatRupiah(report.expense_total)} />
                <Stat
                    label="Bersih"
                    value={formatRupiah(net)}
                    tone={net < 0 ? 'text-danger' : 'text-success'}
                    hint="Setelah refund dan pengeluaran"
                />
                <Stat label="Pesanan" value={report.order_count} hint={`Nilai tagihan ${formatRupiah(report.gross)}`} />
            </div>

            <Card className="mb-4">
                <CardHeader
                    title="Uang Masuk"
                    description={report.chart[0]?.[0].length === 7 ? 'Per bulan' : 'Per hari'}
                />
                <BarChart title="Uang masuk pada periode laporan" bars={report.chart.map(bar)} />
            </Card>

            <div className="grid items-start gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader title="Layanan Terlaris" />
                    <RankList rows={report.services} empty="Belum ada pesanan pada periode ini." />
                </Card>
                <Card>
                    <CardHeader title="Pelanggan Teratas" />
                    <RankList rows={report.customers} empty="Belum ada pesanan pada periode ini." />
                </Card>
                <Card>
                    <CardHeader title="Rincian Uang" />
                    {report.by_method.map((item) => (
                        <Row
                            key={item.method}
                            label={`Masuk lewat ${paymentMethodLabels[item.method] ?? item.method}`}
                            value={formatRupiah(item.total)}
                        />
                    ))}
                    <Row label="Refund ke pelanggan" value={formatRupiah(report.refunded)} />
                    <Row label="Uang masuk periode sebelumnya" value={formatRupiah(previous)} />
                </Card>
                {branch_rows.length > 0 && (
                    <Card>
                        <CardHeader title="Uang Masuk Per Cabang" />
                        {branch_rows.map((branch) => (
                            <Row key={branch.id} label={branch.name} value={formatRupiah(branch.income)} />
                        ))}
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

import { Form, router } from '@inertiajs/react';

import {
    Button,
    Card,
    CardHeader,
    EmptyState,
    Field,
    formatDateTime,
    formatRupiah,
    inputClass,
    orderCode,
    paymentMethodLabels,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Payment, PaymentMethod } from '@/types';

type Row = {
    id: string;
    line_number: number;
    transaction_at: string;
    amount: number;
    method: PaymentMethod;
    reference: string;
    description: string;
    status: 'pending' | 'matched' | 'ignored';
    matched_payment_id: string | null;
};

type Import = {
    id: string;
    file_name: string;
    row_count: number;
    created_at: string;
};

type Props = {
    rows: Row[];
    imports: Import[];
    payments: Payment[];
};

const statusLabels: Record<string, string> = {
    pending: 'Menunggu',
    matched: 'Cocok',
    ignored: 'Diabaikan',
};

export default function ReconciliationIndex({ rows, imports, payments }: Props) {
    const candidates = (row: Row) =>
        payments.filter((payment) => payment.amount === row.amount && payment.method === row.method);

    return (
        <AppLayout title="Rekonsiliasi Mutasi" description="Cocokkan mutasi transfer/QRIS dengan pembayaran tercatat">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Baris Mutasi" description="100 baris terbaru" />
                    {rows.length === 0 ? (
                        <EmptyState title="Belum ada mutasi" description="Impor CSV mutasi bank atau QRIS." />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Tanggal</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Nominal</th>
                                        <th className="px-4 py-2.5 font-medium">Metode</th>
                                        <th className="px-4 py-2.5 font-medium">Referensi</th>
                                        <th className="px-4 py-2.5 font-medium">Status</th>
                                        <th className="px-4 py-2.5 font-medium">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} className="border-t border-border hover:bg-surface-hover">
                                            <td className="px-4 py-2.5 whitespace-nowrap text-muted">
                                                {formatDateTime(row.transaction_at)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(row.amount)}
                                            </td>
                                            <td className="px-4 py-2.5">{paymentMethodLabels[row.method]}</td>
                                            <td className="px-4 py-2.5 text-muted">{row.reference || '—'}</td>
                                            <td className="px-4 py-2.5">
                                                <span
                                                    className={
                                                        row.status === 'matched'
                                                            ? 'text-success'
                                                            : row.status === 'ignored'
                                                              ? 'text-muted'
                                                              : 'text-warning'
                                                    }
                                                >
                                                    {statusLabels[row.status] ?? row.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5">
                                                {row.status === 'pending' && (
                                                    <div className="flex items-center gap-2">
                                                        <select
                                                            aria-label={`Pembayaran untuk mutasi ${row.line_number}`}
                                                            value=""
                                                            onChange={(event) =>
                                                                router.post(
                                                                    `/finance/reconciliation/${row.id}/match`,
                                                                    { payment_id: event.target.value },
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                            className={`${inputClass} min-w-44`}
                                                        >
                                                            <option value="">
                                                                {candidates(row).length > 0
                                                                    ? 'Cocokkan dengan…'
                                                                    : 'Tidak ada yang cocok'}
                                                            </option>
                                                            {candidates(row).map((payment) => (
                                                                <option key={payment.id} value={payment.id}>
                                                                    {orderCode(payment.order_id)},{' '}
                                                                    {formatDateTime(payment.received_at)}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <Button
                                                            variant="secondary"
                                                            onClick={() =>
                                                                router.post(`/finance/reconciliation/${row.id}/ignore`)
                                                            }
                                                        >
                                                            Abaikan
                                                        </Button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <div className="flex flex-col gap-3">
                    <Card>
                        <CardHeader title="Impor Mutasi" description="CSV: tanggal, nominal, metode" />
                        <Form
                            action="/finance/reconciliation"
                            method="post"
                            resetOnSuccess
                            className="flex flex-col gap-3.5 p-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field label="Nama berkas" name="file_name" error={errors.file_name}>
                                        <input
                                            id="file_name"
                                            name="file_name"
                                            placeholder="mutasi-desember.csv"
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field label="Isi CSV" name="csv" error={errors.csv}>
                                        <textarea
                                            id="csv"
                                            name="csv"
                                            rows={8}
                                            required
                                            placeholder={
                                                'tanggal,nominal,metode,referensi\n2026-12-20,26000,transfer,TRX-001'
                                            }
                                            className={`${inputClass} h-auto py-1.5 font-mono text-[13px]`}
                                        />
                                    </Field>
                                    <Button type="submit" loading={processing}>
                                        Impor
                                    </Button>
                                </>
                            )}
                        </Form>
                    </Card>

                    <Card>
                        <CardHeader title="Riwayat Impor" />
                        {imports.length === 0 ? (
                            <p className="p-4 text-[13px] text-muted">Belum ada impor.</p>
                        ) : (
                            <ul className="divide-y divide-border text-[13px]">
                                {imports.map((item) => (
                                    <li key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                                        <span className="truncate">{item.file_name}</span>
                                        <span className="whitespace-nowrap text-muted">{item.row_count} baris</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}

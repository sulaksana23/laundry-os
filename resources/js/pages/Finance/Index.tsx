import { Form, router } from '@inertiajs/react';
import { useState } from 'react';

import {
    Button,
    Card,
    CardHeader,
    EmptyState,
    Field,
    MethodSelect,
    Stat,
    formatDate,
    formatRupiah,
    inputClass,
    paymentMethodLabels,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { CashClosing, Expense } from '@/types';

type Props = {
    expenses: Expense[];
    closings: CashClosing[];
    expected_cash: number;
    cash_in: number;
    cash_out: number;
    today: string;
    is_owner: boolean;
};

export default function FinanceIndex({ expenses, closings, expected_cash, cash_in, cash_out, today, is_owner }: Props) {
    const [counted, setCounted] = useState('');
    const difference = Number(counted) - expected_cash;
    return (
        <AppLayout title="Kas & Pengeluaran" description="Uang tunai hari ini, pengeluaran, dan tutup kasir">
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
                <Stat label="Tunai Masuk Hari Ini" value={formatRupiah(cash_in)} />
                <Stat label="Tunai Keluar Hari Ini" value={formatRupiah(cash_out)} hint="Pengeluaran dan refund" />
                <Stat label="Kas Seharusnya" value={formatRupiah(expected_cash)} hint={formatDate(today)} />
            </div>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Pengeluaran Terbaru" />
                    {expenses.length === 0 ? (
                        <EmptyState title="Belum ada pengeluaran" />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Deskripsi</th>
                                        <th className="px-4 py-2.5 font-medium">Kategori</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Nominal</th>
                                        <th className="px-4 py-2.5 font-medium">Metode</th>
                                        <th className="px-4 py-2.5 font-medium">Tanggal</th>
                                        {is_owner && <th className="px-4 py-2.5 text-right font-medium">Aksi</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {expenses.map((expense) => (
                                        <tr key={expense.id} className="border-t border-border hover:bg-surface-hover">
                                            <td className="px-4 py-2.5">{expense.description}</td>
                                            <td className="px-4 py-2.5 text-muted">{expense.category}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(expense.amount)}
                                            </td>
                                            <td className="px-4 py-2.5">{paymentMethodLabels[expense.method]}</td>
                                            <td className="px-4 py-2.5 text-muted">
                                                {formatDate(expense.incurred_at)}
                                            </td>
                                            {is_owner && (
                                                <td className="px-4 py-2.5 text-right">
                                                    <button
                                                        type="button"
                                                        aria-label={`Hapus ${expense.description}`}
                                                        onClick={() =>
                                                            window.confirm(
                                                                `Hapus pengeluaran ${expense.description} ${formatRupiah(expense.amount)}?`,
                                                            ) &&
                                                            router.post(
                                                                `/finance/expenses/${expense.id}/delete`,
                                                                {},
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                        className="font-medium text-danger hover:underline"
                                                    >
                                                        Hapus
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <Card>
                    <CardHeader title="Catat Pengeluaran" />
                    <Form action="/finance/expenses" method="post" resetOnSuccess className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Deskripsi" name="description" error={errors.description}>
                                    <input id="description" name="description" required className={inputClass} />
                                </Field>
                                <div className="grid grid-cols-2 gap-2">
                                    <Field label="Kategori" name="category" error={errors.category}>
                                        <input id="category" name="category" required className={inputClass} />
                                    </Field>
                                    <Field label="Nominal" name="amount" error={errors.amount}>
                                        <input
                                            id="amount"
                                            name="amount"
                                            type="number"
                                            min="1"
                                            required
                                            className={inputClass}
                                        />
                                    </Field>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <Field label="Metode" name="method" error={errors.method}>
                                        <MethodSelect />
                                    </Field>
                                    <Field label="Tanggal" name="incurred_at" error={errors.incurred_at}>
                                        <input
                                            id="incurred_at"
                                            name="incurred_at"
                                            type="date"
                                            defaultValue={today}
                                            required
                                            className={inputClass}
                                        />
                                    </Field>
                                </div>
                                <Button type="submit" loading={processing}>
                                    Simpan
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>
            </div>

            <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
                <Card className="lg:order-last">
                    <CardHeader title="Tutup Kasir Hari Ini" description="Hitung uang di laci, lalu isi jumlahnya" />
                    <Form
                        action="/finance/cash-closing"
                        method="post"
                        resetOnSuccess
                        options={{ preserveScroll: true }}
                        onSuccess={() => setCounted('')}
                        className="flex flex-col gap-3.5 p-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <input type="hidden" name="closing_date" value={today} />
                                <Field
                                    label="Uang di laci (Rp)"
                                    name="counted_amount"
                                    error={errors.counted_amount ?? errors.closing_date}
                                >
                                    <input
                                        id="counted_amount"
                                        name="counted_amount"
                                        type="number"
                                        min="0"
                                        required
                                        value={counted}
                                        onChange={(event) => setCounted(event.target.value)}
                                        className={inputClass}
                                    />
                                </Field>
                                {counted !== '' && (
                                    <p className="text-[13px]" aria-live="polite">
                                        {difference === 0
                                            ? 'Pas dengan kas seharusnya.'
                                            : `${difference > 0 ? 'Lebih' : 'Kurang'} ${formatRupiah(Math.abs(difference))} dari kas seharusnya.`}
                                    </p>
                                )}
                                <Field label="Catatan" name="note" error={errors.note}>
                                    <input id="note" name="note" className={inputClass} />
                                </Field>
                                <Button type="submit" loading={processing}>
                                    Simpan Tutup Kasir
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>
                <Card className="lg:col-span-2">
                    <CardHeader title="Tutup Kasir" description="Riwayat tutup kasir harian" />
                    {closings.length === 0 ? (
                        <EmptyState title="Belum ada tutup kasir" />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Tanggal</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Perkiraan</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Terhitung</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Selisih</th>
                                        <th className="px-4 py-2.5 font-medium">Catatan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {closings.map((closing) => (
                                        <tr key={closing.id} className="border-t border-border">
                                            <td className="px-4 py-2.5">{formatDate(closing.closing_date)}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(closing.expected_amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(closing.counted_amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(closing.counted_amount - closing.expected_amount)}
                                            </td>
                                            <td className="px-4 py-2.5 text-muted">{closing.note ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>
        </AppLayout>
    );
}

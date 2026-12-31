import { Form, Link, usePage } from '@inertiajs/react';
import { useState } from 'react';

import { Icon } from '@/components/icons';
import {
    Button,
    Card,
    CardHeader,
    Field,
    MethodSelect,
    cn,
    formatDate,
    formatQty,
    formatRupiah,
    inputClass,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Customer, Service } from '@/types';

type Props = { customers: Customer[]; services: Service[]; today: string };

/** Tanggal selesai dari lama pengerjaan, dibulatkan ke hari penuh. */
function dueDate(today: string, minutes: number) {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + Math.ceil(minutes / 1440));
    return date.toISOString().slice(0, 10);
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
    return (
        <div
            className={cn('flex justify-between gap-3', strong && 'border-t border-border pt-3 text-[16px] font-bold')}
        >
            <dt className={strong ? undefined : 'text-muted'}>{label}</dt>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );
}

type ExtraInput = { key: number; service_id: string; quantity: string };

export default function OrderNew({ customers, services, today }: Props) {
    const chosen = new URLSearchParams(usePage().url.split('?')[1]).get('pelanggan') ?? '';
    const [isNew, setIsNew] = useState(customers.length === 0);
    const [serviceId, setServiceId] = useState('');
    const [quantity, setQuantity] = useState('');
    const [due, setDue] = useState('');
    const [fees, setFees] = useState({ express_fee: '0', delivery_fee: '0', discount_amount: '0' });
    const [paid, setPaid] = useState('0');
    const [extras, setExtras] = useState<ExtraInput[]>([]);

    const service = services.find((item) => item.id === serviceId);
    const subtotal = Math.round(Number(quantity) * (service?.price_per_unit ?? 0));
    const extraLines = extras.map((extra) => {
        const item = services.find(({ id }) => id === extra.service_id);
        return { ...extra, item, amount: Math.round(Number(extra.quantity) * (item?.price_per_unit ?? 0)) };
    });
    const total = Math.max(
        0,
        subtotal +
            extraLines.reduce((sum, extra) => sum + extra.amount, 0) +
            Number(fees.express_fee) +
            Number(fees.delivery_fee) -
            Number(fees.discount_amount),
    );

    function chooseService(id: string) {
        setServiceId(id);
        const chosen = services.find((item) => item.id === id);
        if (chosen) setDue(dueDate(today, chosen.duration_minutes));
    }

    function changeExtra(key: number, changes: Partial<ExtraInput>) {
        setExtras(extras.map((extra) => (extra.key === key ? { ...extra, ...changes } : extra)));
        // Tanggal selesai mengikuti layanan yang paling lama.
        const chosen = services.find((item) => item.id === changes.service_id);
        const date = chosen && dueDate(today, chosen.duration_minutes);
        if (date && date > due) setDue(date);
    }

    const tab = (active: boolean) =>
        cn(
            'h-9 flex-1 rounded-lg text-[13px] font-medium',
            active ? 'bg-surface text-foreground shadow-sm' : 'text-muted',
        );

    return (
        <AppLayout
            title="Pesanan Baru"
            description="Terima cucian dari pelanggan"
            actions={
                <Link href="/orders" className="text-[13px] text-muted hover:text-foreground">
                    ← Kembali
                </Link>
            }
        >
            <Form
                action="/orders"
                method="post"
                transform={(data) => ({
                    ...data,
                    extras: extras.map(({ service_id, quantity }) => ({ service_id, quantity })),
                })}
                className="grid items-start gap-4 lg:grid-cols-3"
            >
                {({ errors, processing }) => (
                    <>
                        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
                            <Card>
                                <CardHeader title="Pelanggan" />
                                <div className="flex flex-col gap-3.5 p-4">
                                    <div className="flex gap-1 rounded-xl bg-surface-hover p-1">
                                        <button
                                            type="button"
                                            aria-pressed={!isNew}
                                            onClick={() => setIsNew(false)}
                                            className={tab(!isNew)}
                                        >
                                            Sudah Terdaftar
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={isNew}
                                            onClick={() => setIsNew(true)}
                                            className={tab(isNew)}
                                        >
                                            Pelanggan Baru
                                        </button>
                                    </div>
                                    {isNew ? (
                                        <div className="grid gap-3.5 sm:grid-cols-2">
                                            <Field label="Nama" name="customer_name" error={errors.customer_name}>
                                                <input
                                                    id="customer_name"
                                                    name="customer_name"
                                                    required
                                                    className={inputClass}
                                                />
                                            </Field>
                                            <Field
                                                label="Nomor telepon"
                                                name="customer_phone"
                                                error={errors.customer_phone}
                                            >
                                                <input
                                                    id="customer_phone"
                                                    name="customer_phone"
                                                    type="tel"
                                                    required
                                                    className={inputClass}
                                                />
                                            </Field>
                                        </div>
                                    ) : (
                                        <Field label="Pilih pelanggan" name="customer_id" error={errors.customer_id}>
                                            <select
                                                id="customer_id"
                                                name="customer_id"
                                                defaultValue={chosen}
                                                required
                                                className={inputClass}
                                            >
                                                <option value="">Pilih pelanggan</option>
                                                {customers.map((customer) => (
                                                    <option key={customer.id} value={customer.id}>
                                                        {customer.name} ({customer.phone})
                                                    </option>
                                                ))}
                                            </select>
                                        </Field>
                                    )}
                                </div>
                            </Card>

                            <Card>
                                <CardHeader title="Cucian" />
                                <div className="flex flex-col gap-3.5 p-4">
                                    {services.length === 0 && (
                                        <p className="text-[13px] text-warning">
                                            Belum ada layanan aktif.{' '}
                                            <Link href="/services" className="font-medium underline">
                                                Tambahkan layanan dulu
                                            </Link>
                                            .
                                        </p>
                                    )}
                                    <Field label="Layanan" name="service_id" error={errors.service_id}>
                                        <select
                                            id="service_id"
                                            name="service_id"
                                            required
                                            value={serviceId}
                                            onChange={(event) => chooseService(event.target.value)}
                                            className={inputClass}
                                        >
                                            <option value="">Pilih layanan</option>
                                            {services.map((item) => (
                                                <option key={item.id} value={item.id}>
                                                    {item.name}, {formatRupiah(item.price_per_unit)}/{item.unit}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <div className="grid grid-cols-2 gap-3.5">
                                        <Field
                                            label={service ? `Jumlah (${service.unit})` : 'Jumlah'}
                                            name="quantity"
                                            error={errors.quantity}
                                        >
                                            <input
                                                id="quantity"
                                                name="quantity"
                                                type="number"
                                                inputMode="decimal"
                                                step={service && service.unit !== 'kg' ? '1' : '0.001'}
                                                min={service && service.unit !== 'kg' ? '1' : '0.001'}
                                                required
                                                value={quantity}
                                                onChange={(event) => setQuantity(event.target.value)}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Tanggal selesai" name="due_at" error={errors.due_at}>
                                            <input
                                                id="due_at"
                                                name="due_at"
                                                type="date"
                                                required
                                                value={due}
                                                onChange={(event) => setDue(event.target.value)}
                                                className={inputClass}
                                            />
                                        </Field>
                                    </div>
                                    {extraLines.map(({ key, service_id, quantity, item }, index) => (
                                        <div key={key} className="flex items-end gap-2">
                                            <div className="min-w-0 flex-1">
                                                <Field label={`Layanan ${index + 2}`} name={`extra_service_${key}`}>
                                                    <select
                                                        id={`extra_service_${key}`}
                                                        required
                                                        value={service_id}
                                                        onChange={(event) =>
                                                            changeExtra(key, { service_id: event.target.value })
                                                        }
                                                        className={inputClass}
                                                    >
                                                        <option value="">Pilih layanan</option>
                                                        {services.map((option) => (
                                                            <option key={option.id} value={option.id}>
                                                                {option.name}, {formatRupiah(option.price_per_unit)}/
                                                                {option.unit}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </Field>
                                            </div>
                                            <div className="w-24 shrink-0">
                                                <Field
                                                    label={item ? `Jumlah (${item.unit})` : 'Jumlah'}
                                                    name={`extra_quantity_${key}`}
                                                >
                                                    <input
                                                        id={`extra_quantity_${key}`}
                                                        type="number"
                                                        inputMode="decimal"
                                                        step={item && item.unit !== 'kg' ? '1' : '0.001'}
                                                        min={item && item.unit !== 'kg' ? '1' : '0.001'}
                                                        required
                                                        value={quantity}
                                                        onChange={(event) =>
                                                            changeExtra(key, { quantity: event.target.value })
                                                        }
                                                        className={inputClass}
                                                    />
                                                </Field>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Hapus layanan ${index + 2}`}
                                                onClick={() => setExtras(extras.filter((extra) => extra.key !== key))}
                                                className="flex size-9 shrink-0 items-center justify-center text-muted hover:text-danger"
                                            >
                                                <Icon name="close" className="size-4" />
                                            </button>
                                        </div>
                                    ))}
                                    {errors.extras && (
                                        <p className="text-[12px] text-danger" role="alert">
                                            {errors.extras}
                                        </p>
                                    )}
                                    {service && extras.length < 10 && (
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            className="self-start"
                                            onClick={() =>
                                                setExtras([
                                                    ...extras,
                                                    { key: Date.now(), service_id: '', quantity: '' },
                                                ])
                                            }
                                        >
                                            <Icon name="plus" className="size-4" />
                                            Tambah Layanan Lain
                                        </Button>
                                    )}
                                    <div className="grid grid-cols-3 gap-3.5">
                                        {(
                                            [
                                                ['express_fee', 'Express'],
                                                ['delivery_fee', 'Antar'],
                                                ['discount_amount', 'Diskon'],
                                            ] as const
                                        ).map(([name, label]) => (
                                            <Field key={name} label={`${label} (Rp)`} name={name} error={errors[name]}>
                                                <input
                                                    id={name}
                                                    name={name}
                                                    type="number"
                                                    min="0"
                                                    required
                                                    value={fees[name]}
                                                    onChange={(event) =>
                                                        setFees({ ...fees, [name]: event.target.value })
                                                    }
                                                    className={inputClass}
                                                />
                                            </Field>
                                        ))}
                                    </div>
                                    <Field
                                        label="Catatan internal"
                                        name="internal_note"
                                        error={errors.internal_note}
                                        hint="Hanya terlihat oleh staf."
                                    >
                                        <textarea
                                            id="internal_note"
                                            name="internal_note"
                                            rows={2}
                                            maxLength={500}
                                            className={`${inputClass} h-auto py-2`}
                                        />
                                    </Field>
                                </div>
                            </Card>
                        </div>

                        <Card className="lg:sticky lg:top-20">
                            <CardHeader title="Tagihan" />
                            <div className="flex flex-col gap-4 p-4">
                                <dl className="flex flex-col gap-2 text-[13px]">
                                    <Line
                                        label={
                                            service && quantity
                                                ? `${formatQty(quantity)} ${service.unit} × ${formatRupiah(service.price_per_unit)}`
                                                : 'Subtotal'
                                        }
                                        value={formatRupiah(subtotal)}
                                    />
                                    {extraLines.map(
                                        ({ key, item, quantity, amount }) =>
                                            item && (
                                                <Line
                                                    key={key}
                                                    label={`${item.name}, ${formatQty(quantity || 0)} ${item.unit}`}
                                                    value={formatRupiah(amount)}
                                                />
                                            ),
                                    )}
                                    {Number(fees.express_fee) > 0 && (
                                        <Line label="Express" value={formatRupiah(fees.express_fee)} />
                                    )}
                                    {Number(fees.delivery_fee) > 0 && (
                                        <Line label="Antar" value={formatRupiah(fees.delivery_fee)} />
                                    )}
                                    {Number(fees.discount_amount) > 0 && (
                                        <Line label="Diskon" value={`-${formatRupiah(fees.discount_amount)}`} />
                                    )}
                                    {due && <Line label="Selesai" value={formatDate(due)} />}
                                    <Line label="Total" value={formatRupiah(total)} strong />
                                </dl>
                                <Field label="Dibayar sekarang (Rp)" name="paid_now" error={errors.paid_now}>
                                    <input
                                        id="paid_now"
                                        name="paid_now"
                                        type="number"
                                        min="0"
                                        max={total}
                                        required
                                        value={paid}
                                        onChange={(event) => setPaid(event.target.value)}
                                        className={inputClass}
                                    />
                                </Field>
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        className="flex-1"
                                        onClick={() => setPaid(String(total))}
                                    >
                                        Lunas
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        className="flex-1"
                                        onClick={() => setPaid('0')}
                                    >
                                        Nanti
                                    </Button>
                                </div>
                                {Number(paid) > 0 && (
                                    <Field
                                        label="Metode pembayaran"
                                        name="payment_method"
                                        error={errors.payment_method}
                                    >
                                        <MethodSelect id="payment_method" name="payment_method" />
                                    </Field>
                                )}
                                <Button type="submit" loading={processing} className="h-11 text-[14px]">
                                    Simpan Pesanan
                                </Button>
                            </div>
                        </Card>
                    </>
                )}
            </Form>
        </AppLayout>
    );
}

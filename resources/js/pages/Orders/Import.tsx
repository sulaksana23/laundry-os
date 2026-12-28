import { Form, Link } from '@inertiajs/react';

import { Button, Card, CardHeader, Field, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Service } from '@/types';

type Props = { services: Service[] };

export default function OrdersImport({ services }: Props) {
    return (
        <AppLayout
            title="Impor Pesanan"
            description="Tempel CSV pesanan untuk menambah banyak pesanan sekaligus"
            actions={
                <Link href="/orders" className="text-[13px] text-muted hover:text-foreground">
                    ← Kembali
                </Link>
            }
        >
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Tempel CSV" description="Maksimal 100 baris per impor" />
                    <Form action="/orders/import" method="post" className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Isi CSV" name="csv" error={errors.csv}>
                                    <textarea
                                        id="csv"
                                        name="csv"
                                        rows={12}
                                        required
                                        placeholder={
                                            'nama,no_hp,layanan,jumlah,target_selesai\nMade Arya,081200000001,Cuci + Setrika,2.5,2026-12-22'
                                        }
                                        className={`${inputClass} h-auto py-1.5 font-mono text-[13px]`}
                                    />
                                </Field>
                                <Button type="submit" loading={processing} className="self-start">
                                    Impor
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>

                <Card>
                    <CardHeader title="Format Kolom" />
                    <div className="flex flex-col gap-2 p-4 text-[13px] text-muted">
                        <p>
                            <span className="text-foreground">Wajib:</span> nama, no_hp, layanan, jumlah, target_selesai
                        </p>
                        <p>
                            <span className="text-foreground">Opsional:</span> biaya_express, biaya_antar, diskon,
                            catatan_internal
                        </p>
                        <p>Pemisah koma atau titik koma. Tanggal YYYY-MM-DD.</p>
                        <div className="mt-1">
                            <p className="mb-1 text-foreground">Layanan aktif di cabang ini:</p>
                            <ul className="list-disc pl-4">
                                {services.map((service) => (
                                    <li key={service.id}>
                                        {service.name} ({service.unit})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </Card>
            </div>
        </AppLayout>
    );
}

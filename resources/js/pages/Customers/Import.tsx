import { Form, Link } from '@inertiajs/react';

import { Button, Card, CardHeader, Field, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Customer } from '@/types';

type Props = { customers: Customer[] };

export default function CustomersImport({ customers }: Props) {
    return (
        <AppLayout
            title="Impor Pelanggan"
            description="Tempel CSV pelanggan"
            actions={
                <Link href="/customers" className="text-[13px] text-muted hover:text-foreground">
                    ← Kembali
                </Link>
            }
        >
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Tempel CSV" description="Nomor yang sudah terdaftar akan dilewati" />
                    <Form action="/customers/import" method="post" className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Isi CSV" name="csv" error={errors.csv}>
                                    <textarea
                                        id="csv"
                                        name="csv"
                                        rows={10}
                                        required
                                        placeholder={'nama,no_hp\nMade Arya,081200000001'}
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
                    <CardHeader title="Ringkasan" description={`${customers.length} pelanggan terdaftar`} />
                    <div className="p-3 text-[13px] text-muted">
                        <p>
                            <span className="text-foreground">Kolom wajib:</span> nama, no_hp
                        </p>
                        <p className="mt-1">
                            Nomor dinormalisasi ke format diawali 0. Duplikat di dalam berkas hanya diambil yang
                            pertama.
                        </p>
                    </div>
                </Card>
            </div>
        </AppLayout>
    );
}

import { Form, router } from '@inertiajs/react';
import { useState } from 'react';

import { Button, Card, CardHeader, EmptyState, Field, formatRupiah, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import type { Service } from '@/types';

type Props = {
    services: Service[];
};

export default function ServicesIndex({ services }: Props) {
    const { isOwner } = useRole();
    const [editing, setEditing] = useState<Service | null>(null);

    function toggle({ id, name, description, unit, price_per_unit, duration_minutes, is_active }: Service) {
        router.post(
            `/services/${id}`,
            { name, description, unit, price_per_unit, duration_minutes, is_active: !is_active },
            { preserveScroll: true },
        );
    }

    return (
        <AppLayout title="Layanan" description="Katalog harga layanan">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className={isOwner ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <CardHeader title="Katalog Layanan" />
                    {services.length === 0 ? (
                        <EmptyState
                            title="Belum ada layanan"
                            description={
                                isOwner
                                    ? 'Tambahkan layanan pertama di formulir samping.'
                                    : 'Pemilik belum mengisi katalog.'
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Nama</th>
                                        <th className="px-4 py-2.5 font-medium">Satuan</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Harga</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Durasi</th>
                                        <th className="px-4 py-2.5 font-medium">Status</th>
                                        {isOwner && <th className="px-4 py-2.5 text-right font-medium">Aksi</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {services.map((service) => (
                                        <tr key={service.id} className="border-t border-border hover:bg-surface-hover">
                                            <td className="px-4 py-2.5">
                                                <p className="font-medium">{service.name}</p>
                                                {service.description && (
                                                    <p className="text-[12px] text-muted">{service.description}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-2.5">{service.unit}</td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatRupiah(service.price_per_unit)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {Math.round(service.duration_minutes / 60)} jam
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <span className={service.is_active ? 'text-success' : 'text-muted'}>
                                                    {service.is_active ? 'Aktif' : 'Nonaktif'}
                                                </span>
                                            </td>
                                            {isOwner && (
                                                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditing(service)}
                                                        aria-label={`Ubah ${service.name}`}
                                                        className="p-1.5 font-medium text-accent hover:underline"
                                                    >
                                                        Ubah
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggle(service)}
                                                        aria-label={`${service.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${service.name}`}
                                                        className="p-1.5 font-medium text-muted hover:underline"
                                                    >
                                                        {service.is_active ? 'Nonaktifkan' : 'Aktifkan'}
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

                {isOwner && (
                    <Card>
                        <CardHeader
                            title={editing ? 'Ubah Layanan' : 'Tambah Layanan'}
                            description={editing ? 'Harga baru hanya berlaku untuk pesanan berikutnya' : undefined}
                        />
                        <Form
                            key={editing?.id ?? 'baru'}
                            action={editing ? `/services/${editing.id}` : '/services'}
                            method="post"
                            resetOnSuccess
                            onSuccess={() => setEditing(null)}
                            options={{ preserveScroll: true }}
                            className="flex flex-col gap-3.5 p-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field label="Nama layanan" name="name" error={errors.name}>
                                        <input
                                            id="name"
                                            name="name"
                                            defaultValue={editing?.name}
                                            required
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field label="Deskripsi" name="description" error={errors.description}>
                                        <input
                                            id="description"
                                            name="description"
                                            defaultValue={editing?.description}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Field label="Satuan" name="unit" error={errors.unit}>
                                            <select
                                                id="unit"
                                                name="unit"
                                                defaultValue={editing?.unit}
                                                className={inputClass}
                                            >
                                                <option value="kg">kg</option>
                                                <option value="pcs">pcs</option>
                                                <option value="pasang">pasang</option>
                                            </select>
                                        </Field>
                                        <Field
                                            label="Harga per satuan"
                                            name="price_per_unit"
                                            error={errors.price_per_unit}
                                        >
                                            <input
                                                id="price_per_unit"
                                                name="price_per_unit"
                                                defaultValue={editing?.price_per_unit}
                                                type="number"
                                                min="0"
                                                required
                                                className={inputClass}
                                            />
                                        </Field>
                                    </div>
                                    <Field
                                        label="Lama pengerjaan (menit)"
                                        hint="1 hari = 1440 menit. Dipakai untuk mengisi tanggal selesai."
                                        name="duration_minutes"
                                        error={errors.duration_minutes}
                                    >
                                        <input
                                            id="duration_minutes"
                                            name="duration_minutes"
                                            type="number"
                                            min="1"
                                            max="43200"
                                            defaultValue={editing?.duration_minutes ?? 2880}
                                            className={inputClass}
                                        />
                                    </Field>
                                    {editing && (
                                        <input type="hidden" name="is_active" value={String(editing.is_active)} />
                                    )}
                                    <Button type="submit" loading={processing}>
                                        Simpan
                                    </Button>
                                    {editing && (
                                        <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                                            Batal
                                        </Button>
                                    )}
                                </>
                            )}
                        </Form>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

import { Form, router } from '@inertiajs/react';

import { Button, Card, CardHeader, EmptyState, Field, formatQty, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { InventoryItem, Service } from '@/types';

type Recipe = {
    id: string;
    service_id: string;
    item_id: string;
    consume_at_status: string;
    quantity_per_service_unit: string | number;
};

type Props = {
    recipes: Recipe[];
    services: Service[];
    items: InventoryItem[];
};

const statusLabels: Record<string, string> = {
    washing: 'Dicuci',
    drying: 'Dikeringkan',
    ironing: 'Disetrika',
    ready: 'Siap diambil',
    completed: 'Selesai',
};

export default function RecipesIndex({ recipes, services, items }: Props) {
    const serviceName = (id: string) => services.find((service) => service.id === id)?.name ?? id;
    const itemName = (id: string) => items.find((item) => item.id === id)?.name ?? id;

    return (
        <AppLayout title="Resep Persediaan" description="Pemakaian bahan otomatis per layanan dan tahap">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Daftar Resep" />
                    {recipes.length === 0 ? (
                        <EmptyState
                            title="Belum ada resep"
                            description="Tanpa resep, stok dikelola manual lewat mutasi persediaan."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Layanan</th>
                                        <th className="px-4 py-2.5 font-medium">Bahan</th>
                                        <th className="px-4 py-2.5 font-medium">Tahap</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Per satuan</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recipes.map((recipe) => (
                                        <tr key={recipe.id} className="border-t border-border hover:bg-surface-hover">
                                            <td className="px-4 py-2.5">{serviceName(recipe.service_id)}</td>
                                            <td className="px-4 py-2.5">{itemName(recipe.item_id)}</td>
                                            <td className="px-4 py-2.5">
                                                {statusLabels[recipe.consume_at_status] ?? recipe.consume_at_status}
                                            </td>
                                            <td className="px-4 py-2.5 text-right tabular-nums">
                                                {formatQty(recipe.quantity_per_service_unit)}
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        window.confirm(
                                                            `Hapus resep ${itemName(recipe.item_id)} untuk ${serviceName(recipe.service_id)}?`,
                                                        ) &&
                                                        router.post(
                                                            `/recipes/${recipe.id}/delete`,
                                                            {},
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                    className="font-medium text-danger hover:underline"
                                                >
                                                    Hapus
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <Card>
                    <CardHeader title="Tambah Resep" />
                    <Form action="/recipes" method="post" resetOnSuccess className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Layanan" name="service_id" error={errors.service_id}>
                                    <select id="service_id" name="service_id" required className={inputClass}>
                                        <option value="">Pilih layanan</option>
                                        {services.map((service) => (
                                            <option key={service.id} value={service.id}>
                                                {service.name} ({service.unit})
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Bahan" name="item_id" error={errors.item_id}>
                                    <select id="item_id" name="item_id" required className={inputClass}>
                                        <option value="">Pilih bahan</option>
                                        {items.map((item) => (
                                            <option key={item.id} value={item.id}>
                                                {item.name} ({item.unit})
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field
                                    label="Dipakai pada tahap"
                                    name="consume_at_status"
                                    error={errors.consume_at_status}
                                >
                                    <select id="consume_at_status" name="consume_at_status" className={inputClass}>
                                        <option value="washing">Dicuci</option>
                                        <option value="drying">Dikeringkan</option>
                                        <option value="ironing">Disetrika</option>
                                        <option value="ready">Siap diambil</option>
                                        <option value="completed">Selesai</option>
                                    </select>
                                </Field>
                                <Field
                                    label="Jumlah per satuan layanan"
                                    name="quantity_per_service_unit"
                                    error={errors.quantity_per_service_unit}
                                >
                                    <input
                                        id="quantity_per_service_unit"
                                        name="quantity_per_service_unit"
                                        type="number"
                                        step="0.001"
                                        min="0.001"
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <Button type="submit" loading={processing}>
                                    Simpan
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>
            </div>
        </AppLayout>
    );
}

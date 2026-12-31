import { Form } from '@inertiajs/react';
import { useState } from 'react';

import {
    Button,
    Card,
    CardHeader,
    EmptyState,
    Field,
    formatDateTime,
    formatQty,
    formatRupiah,
    inputClass,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import type { InventoryItem, InventoryMovement } from '@/types';

type Props = {
    items: InventoryItem[];
    movements: InventoryMovement[];
};

const movementLabels: Record<string, string> = {
    opening: 'Saldo awal',
    purchase: 'Pembelian',
    adjustment: 'Penyesuaian',
    usage: 'Pemakaian',
};

export default function InventoryIndex({ items, movements }: Props) {
    const { isOwner } = useRole();
    const [itemId, setItemId] = useState(items[0]?.id ?? '');
    const [type, setType] = useState('purchase');
    const [editing, setEditing] = useState<InventoryItem | null>(null);
    const selected = items.find((item) => item.id === itemId) ?? items[0];

    return (
        <AppLayout title="Persediaan" description="Bahan operasional dan mutasi stok">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Daftar Bahan" />
                    {items.length === 0 ? (
                        <EmptyState
                            title="Belum ada bahan"
                            description={
                                isOwner ? 'Tambahkan bahan di formulir samping.' : 'Pemilik belum mengisi daftar bahan.'
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Nama</th>
                                        <th className="px-4 py-2.5 font-medium">Kategori</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Stok</th>
                                        <th className="px-4 py-2.5 text-right font-medium">Minimum</th>
                                        {isOwner && (
                                            <th className="px-4 py-2.5 text-right font-medium">Harga satuan</th>
                                        )}
                                        {isOwner && <th className="px-4 py-2.5 text-right font-medium">Aksi</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const low = Number(item.quantity) <= Number(item.min_quantity);
                                        return (
                                            <tr key={item.id} className="border-t border-border hover:bg-surface-hover">
                                                <td className="px-4 py-2.5 font-medium">{item.name}</td>
                                                <td className="px-4 py-2.5 text-muted">{item.category}</td>
                                                <td
                                                    className={`px-4 py-2.5 text-right tabular-nums ${low ? 'font-medium text-warning' : ''}`}
                                                >
                                                    {formatQty(item.quantity)} {item.unit}
                                                </td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">
                                                    {formatQty(item.min_quantity)} {item.unit}
                                                </td>
                                                {isOwner && (
                                                    <td className="px-4 py-2.5 text-right tabular-nums">
                                                        {formatRupiah(item.unit_price)}
                                                    </td>
                                                )}
                                                {isOwner && (
                                                    <td className="px-4 py-2.5 text-right">
                                                        <button
                                                            type="button"
                                                            aria-label={`Ubah ${item.name}`}
                                                            onClick={() => setEditing(item)}
                                                            className="font-medium text-accent hover:underline"
                                                        >
                                                            Ubah
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                <div className="flex min-w-0 flex-col gap-4">
                    {editing && (
                        <Card>
                            <CardHeader title="Ubah Bahan" description="Jumlah stok diubah lewat Catat Stok" />
                            <Form
                                key={editing.id}
                                action={`/inventory/${editing.id}`}
                                method="post"
                                options={{ preserveScroll: true }}
                                onSuccess={() => setEditing(null)}
                                className="flex flex-col gap-3.5 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field label="Nama bahan" name="edit_name" error={errors.name}>
                                            <input
                                                id="edit_name"
                                                name="name"
                                                autoFocus
                                                required
                                                minLength={2}
                                                maxLength={120}
                                                defaultValue={editing.name}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Kategori" name="edit_category" error={errors.category}>
                                            <input
                                                id="edit_category"
                                                name="category"
                                                required
                                                maxLength={60}
                                                defaultValue={editing.category}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <div className="grid grid-cols-2 gap-3">
                                            <Field
                                                label={`Minimum (${editing.unit})`}
                                                name="edit_min"
                                                error={errors.min_quantity}
                                            >
                                                <input
                                                    id="edit_min"
                                                    name="min_quantity"
                                                    type="number"
                                                    step="0.001"
                                                    min="0"
                                                    required
                                                    defaultValue={Number(editing.min_quantity)}
                                                    className={inputClass}
                                                />
                                            </Field>
                                            <Field
                                                label="Harga satuan (Rp)"
                                                name="edit_price"
                                                error={errors.unit_price}
                                            >
                                                <input
                                                    id="edit_price"
                                                    name="unit_price"
                                                    type="number"
                                                    min="0"
                                                    required
                                                    defaultValue={editing.unit_price}
                                                    className={inputClass}
                                                />
                                            </Field>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button type="submit" loading={processing} className="flex-1">
                                                Simpan
                                            </Button>
                                            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                                                Batal
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </Form>
                        </Card>
                    )}
                    {selected && (
                        <Card>
                            <CardHeader
                                title="Catat Stok"
                                description="Pembelian, pemakaian, atau hasil hitung ulang"
                            />
                            <Form
                                action={`/inventory/${selected.id}/movements`}
                                method="post"
                                resetOnSuccess
                                options={{ preserveScroll: true }}
                                transform={(data) => ({
                                    ...data,
                                    quantity_delta: type === 'usage' ? `-${data.quantity_delta}` : data.quantity_delta,
                                })}
                                className="flex flex-col gap-3.5 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field label="Bahan" name="item">
                                            <select
                                                id="item"
                                                value={selected.id}
                                                onChange={(event) => setItemId(event.target.value)}
                                                className={inputClass}
                                            >
                                                {items.map((item) => (
                                                    <option key={item.id} value={item.id}>
                                                        {item.name} (stok {formatQty(item.quantity)} {item.unit})
                                                    </option>
                                                ))}
                                            </select>
                                        </Field>
                                        <div className="grid grid-cols-2 gap-3">
                                            <Field label="Jenis" name="movement_type" error={errors.movement_type}>
                                                <select
                                                    id="movement_type"
                                                    name="movement_type"
                                                    value={type}
                                                    onChange={(event) => setType(event.target.value)}
                                                    className={inputClass}
                                                >
                                                    <option value="purchase">Pembelian</option>
                                                    <option value="usage">Pemakaian</option>
                                                    <option value="adjustment">Penyesuaian</option>
                                                </select>
                                            </Field>
                                            <Field
                                                label={`Jumlah (${selected.unit})`}
                                                name="quantity_delta"
                                                error={errors.quantity_delta}
                                                hint={type === 'adjustment' ? 'Pakai minus bila berkurang.' : undefined}
                                            >
                                                <input
                                                    id="quantity_delta"
                                                    name="quantity_delta"
                                                    type="number"
                                                    step="0.001"
                                                    min={type === 'adjustment' ? undefined : '0.001'}
                                                    required
                                                    className={inputClass}
                                                />
                                            </Field>
                                        </div>
                                        {type === 'purchase' && (
                                            <Field
                                                label="Total harga beli (Rp)"
                                                name="cost_amount"
                                                error={errors.cost_amount}
                                            >
                                                <input
                                                    id="cost_amount"
                                                    name="cost_amount"
                                                    type="number"
                                                    min="0"
                                                    className={inputClass}
                                                />
                                            </Field>
                                        )}
                                        <Field label="Catatan" name="note" error={errors.note}>
                                            <input
                                                id="note"
                                                name="note"
                                                required
                                                minLength={3}
                                                maxLength={300}
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Button type="submit" loading={processing}>
                                            Simpan Mutasi
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </Card>
                    )}
                    {isOwner && (
                        <Card>
                            <CardHeader title="Tambah Bahan" />
                            <Form
                                action="/inventory"
                                method="post"
                                resetOnSuccess
                                className="flex flex-col gap-3.5 p-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field label="Nama bahan" name="name" error={errors.name}>
                                            <input id="name" name="name" required className={inputClass} />
                                        </Field>
                                        <div className="grid grid-cols-2 gap-2">
                                            <Field label="Kategori" name="category" error={errors.category}>
                                                <input id="category" name="category" required className={inputClass} />
                                            </Field>
                                            <Field label="Satuan" name="unit" error={errors.unit}>
                                                <input
                                                    id="unit"
                                                    name="unit"
                                                    required
                                                    className={inputClass}
                                                    placeholder="liter"
                                                />
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                            <Field label="Stok" name="quantity" error={errors.quantity}>
                                                <input
                                                    id="quantity"
                                                    name="quantity"
                                                    type="number"
                                                    step="0.001"
                                                    defaultValue={0}
                                                    className={inputClass}
                                                />
                                            </Field>
                                            <Field label="Minimum" name="min_quantity" error={errors.min_quantity}>
                                                <input
                                                    id="min_quantity"
                                                    name="min_quantity"
                                                    type="number"
                                                    step="0.001"
                                                    defaultValue={0}
                                                    className={inputClass}
                                                />
                                            </Field>
                                            <Field label="Harga satuan" name="unit_price" error={errors.unit_price}>
                                                <input
                                                    id="unit_price"
                                                    name="unit_price"
                                                    type="number"
                                                    min="0"
                                                    defaultValue={0}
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
                    )}
                </div>
            </div>

            <Card className="mt-4">
                <CardHeader title="Mutasi Stok Terbaru" description="50 pergerakan terakhir" />
                {movements.length === 0 ? (
                    <EmptyState title="Belum ada mutasi" />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px]">
                            <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                <tr>
                                    <th className="px-4 py-2.5 font-medium">Bahan</th>
                                    <th className="px-4 py-2.5 font-medium">Jenis</th>
                                    <th className="px-4 py-2.5 text-right font-medium">Selisih</th>
                                    <th className="px-4 py-2.5 font-medium">Catatan</th>
                                    <th className="px-4 py-2.5 font-medium">Waktu</th>
                                </tr>
                            </thead>
                            <tbody>
                                {movements.map((movement) => (
                                    <tr key={movement.id} className="border-t border-border">
                                        <td className="px-4 py-2.5 font-medium">
                                            {items.find((item) => item.id === movement.item_id)?.name ?? '—'}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            {movementLabels[movement.movement_type] ?? movement.movement_type}
                                        </td>
                                        <td className="px-4 py-2.5 text-right tabular-nums">
                                            {Number(movement.quantity_delta) > 0 && '+'}
                                            {formatQty(movement.quantity_delta)}{' '}
                                            {items.find((item) => item.id === movement.item_id)?.unit}
                                        </td>
                                        <td className="px-4 py-2.5 text-muted">{movement.note}</td>
                                        <td className="px-4 py-2.5 text-muted">
                                            {formatDateTime(movement.created_at)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </AppLayout>
    );
}

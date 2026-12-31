import { Form, Link, router } from '@inertiajs/react';
import { useState } from 'react';

import {
    Button,
    ButtonLink,
    Card,
    CardHeader,
    EmptyState,
    Field,
    Pagination,
    formatDate,
    inputClass,
} from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { useRole } from '@/lib/role';
import type { Customer, Paginated } from '@/types';

type Props = {
    customers: Paginated<Customer>;
    filters: { search?: string };
};

export default function CustomersIndex({ customers, filters }: Props) {
    const { isOwner } = useRole();
    const [search, setSearch] = useState(filters.search ?? '');

    return (
        <AppLayout title="Pelanggan" description="Data pelanggan cabang">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader
                        title="Daftar Pelanggan"
                        description={`${customers.total ?? customers.data.length} pelanggan`}
                        actions={
                            isOwner && (
                                <div className="flex gap-2">
                                    <ButtonLink href="/customers/import" variant="secondary">
                                        Impor
                                    </ButtonLink>
                                    <a
                                        href="/customers/export"
                                        className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-raised px-3.5 text-[13px] font-semibold hover:bg-surface-hover"
                                    >
                                        Ekspor
                                    </a>
                                </div>
                            )
                        }
                    />
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            router.get('/customers', { search }, { preserveState: true, replace: true });
                        }}
                        className="border-b border-border p-4"
                    >
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Cari nama atau nomor telepon"
                            aria-label="Cari pelanggan"
                            className={`${inputClass} max-w-sm`}
                        />
                    </form>

                    {customers.data.length === 0 ? (
                        <EmptyState
                            title="Belum ada pelanggan"
                            description="Tambahkan pelanggan lewat formulir di samping."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-[13px]">
                                <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                    <tr>
                                        <th className="px-4 py-2.5 font-medium">Nama</th>
                                        <th className="px-4 py-2.5 font-medium">Telepon</th>
                                        <th className="px-4 py-2.5 font-medium">Terdaftar</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {customers.data.map((customer) => (
                                        <tr key={customer.id} className="border-t border-border hover:bg-surface-hover">
                                            <td className="px-4 py-2.5">
                                                <Link
                                                    href={`/customers/${customer.id}`}
                                                    className="text-accent hover:underline"
                                                >
                                                    {customer.name}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-2.5 tabular-nums">{customer.phone}</td>
                                            <td className="px-4 py-2.5 text-muted">
                                                {formatDate(customer.created_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <Pagination links={customers.links} />
                </Card>

                <Card>
                    <CardHeader title="Tambah Pelanggan" />
                    <Form action="/customers" method="post" resetOnSuccess className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Nama" name="name" error={errors.name}>
                                    <input id="name" name="name" required className={inputClass} />
                                </Field>
                                <Field label="Nomor telepon" name="phone" error={errors.phone}>
                                    <input id="phone" name="phone" required className={inputClass} />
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

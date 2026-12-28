import { Form, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import { Icon } from '@/components/icons';
import { Button, ButtonLink, Card, CardHeader, Field, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Branch, SharedProps, User, UserRole } from '@/types';

type BranchOption = { id: string; name: string; active: boolean };

type Props = {
    branch: Branch | null;
    staff: User[];
    branches: BranchOption[];
    timezones: { value: string; label: string }[];
    is_owner: boolean;
};

const roleLabels: Record<string, string> = {
    owner: 'Pemilik',
    cashier: 'Kasir',
    operator: 'Operator',
};

export default function SettingsIndex({ branch, staff, branches, timezones, is_owner }: Props) {
    const [resetting, setResetting] = useState<User | null>(null);
    const me = usePage<SharedProps>().props.auth.user?.id;

    function updateStaff(member: User, changes: { role?: UserRole; is_active?: boolean }) {
        router.post(
            `/settings/staff/${member.id}`,
            { role: member.role, is_active: member.is_active, ...changes },
            { preserveScroll: true },
        );
    }

    return (
        <AppLayout
            title="Pengaturan"
            description="Usaha, cabang, staf, dan akun Anda"
            actions={
                is_owner && (
                    <div className="flex gap-2">
                        <ButtonLink href="/settings/backup" variant="secondary">
                            Cadangan Data
                        </ButtonLink>
                        <ButtonLink href="/license" variant="secondary">
                            Lisensi
                        </ButtonLink>
                    </div>
                )
            }
        >
            {branches.length > 1 && (
                <Card className="mb-4">
                    <CardHeader title="Cabang Aktif" description="Pindah cabang yang boleh diakses akun ini" />
                    <div className="flex flex-wrap gap-2 p-4">
                        {branches.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                aria-pressed={option.active}
                                onClick={() => router.post('/settings/branch', { branch_id: option.id })}
                                className={
                                    option.active
                                        ? 'inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-medium text-accent-foreground'
                                        : 'inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3.5 text-[13px] hover:bg-surface-hover'
                                }
                            >
                                <Icon name="transfer" className="size-3.5" />
                                {option.name}
                            </button>
                        ))}
                    </div>
                </Card>
            )}

            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader title="Profil Usaha" />
                    <Form action="/settings/profile" method="post" className="flex flex-col gap-3.5 p-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Nama usaha" name="name" error={errors.name}>
                                    <input
                                        id="name"
                                        name="name"
                                        defaultValue={branch?.name ?? ''}
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <div className="grid grid-cols-2 gap-2">
                                    <Field label="Telepon" name="phone" error={errors.phone}>
                                        <input
                                            id="phone"
                                            name="phone"
                                            defaultValue={branch?.phone ?? ''}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field label="Email" name="email" error={errors.email}>
                                        <input
                                            id="email"
                                            name="email"
                                            type="email"
                                            defaultValue={branch?.email ?? ''}
                                            className={inputClass}
                                        />
                                    </Field>
                                </div>
                                <Field
                                    label="Zona waktu"
                                    name="timezone"
                                    error={errors.timezone}
                                    hint="Menentukan pergantian hari pada laporan dan jatuh tempo."
                                >
                                    <select
                                        id="timezone"
                                        name="timezone"
                                        defaultValue={branch?.timezone}
                                        className={inputClass}
                                    >
                                        {timezones.map((zone) => (
                                            <option key={zone.value} value={zone.value}>
                                                {zone.label}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Alamat" name="address" error={errors.address}>
                                    <textarea
                                        id="address"
                                        name="address"
                                        rows={2}
                                        defaultValue={branch?.address ?? ''}
                                        className={`${inputClass} h-auto py-1.5`}
                                    />
                                </Field>
                                <Button type="submit" loading={processing} disabled={!is_owner} className="self-start">
                                    Simpan Profil
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>

                <Card>
                    <CardHeader title="Staf" description="Akun yang dapat mengakses cabang" />
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px]">
                            <thead className="bg-surface-raised text-left text-[12px] text-muted">
                                <tr>
                                    <th className="px-4 py-2.5 font-medium">Nama</th>
                                    <th className="px-4 py-2.5 font-medium">Peran</th>
                                    <th className="px-4 py-2.5 font-medium">Status</th>
                                    <th className="px-4 py-2.5 font-medium">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {staff.map((member) => (
                                    <tr key={member.id} className="border-t border-border">
                                        <td className="px-4 py-2.5">
                                            <p className="font-medium">{member.full_name}</p>
                                            <p className="text-[12px] text-muted">{member.email}</p>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            {is_owner && member.id !== me && member.role !== 'owner' ? (
                                                <select
                                                    aria-label={`Peran ${member.full_name}`}
                                                    value={member.role}
                                                    onChange={(event) =>
                                                        updateStaff(member, { role: event.target.value as UserRole })
                                                    }
                                                    className={`${inputClass} min-w-28`}
                                                >
                                                    <option value="cashier">Kasir</option>
                                                    <option value="operator">Operator</option>
                                                </select>
                                            ) : (
                                                (roleLabels[member.role] ?? member.role)
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <span className={member.is_active ? 'text-success' : 'text-muted'}>
                                                {member.is_active ? 'Aktif' : 'Nonaktif'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            {is_owner && member.id !== me && member.role !== 'owner' && (
                                                <div className="flex flex-col items-start gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            updateStaff(member, { is_active: !member.is_active })
                                                        }
                                                        className="font-medium text-accent hover:underline"
                                                    >
                                                        {member.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setResetting(member)}
                                                        className="font-medium text-muted hover:underline"
                                                    >
                                                        Reset sandi
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {resetting && (
                        <Form
                            key={resetting.id}
                            action={`/settings/staff/${resetting.id}/password`}
                            method="post"
                            options={{ preserveScroll: true }}
                            onSuccess={() => setResetting(null)}
                            className="flex flex-col gap-3 border-t border-border p-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field
                                        label={`Kata sandi baru untuk ${resetting.full_name}`}
                                        name="staff_password"
                                        error={errors.password}
                                        hint="Beri tahu orangnya langsung, lalu minta ia menggantinya sendiri."
                                    >
                                        <input
                                            id="staff_password"
                                            name="password"
                                            type="password"
                                            autoComplete="new-password"
                                            autoFocus
                                            required
                                            className={inputClass}
                                        />
                                    </Field>
                                    <div className="flex gap-2">
                                        <Button type="submit" loading={processing}>
                                            Simpan Sandi
                                        </Button>
                                        <Button type="button" variant="secondary" onClick={() => setResetting(null)}>
                                            Batal
                                        </Button>
                                    </div>
                                </>
                            )}
                        </Form>
                    )}
                </Card>
            </div>

            <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
                {is_owner && (
                    <Card>
                        <CardHeader title="Tambah Staf" description="Kasir atau operator cabang" />
                        <Form
                            action="/settings/staff"
                            method="post"
                            resetOnSuccess
                            className="flex flex-col gap-3.5 p-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field label="Nama lengkap" name="full_name" error={errors.full_name}>
                                        <input id="full_name" name="full_name" required className={inputClass} />
                                    </Field>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Field label="Email" name="email" error={errors.email}>
                                            <input
                                                id="email"
                                                name="email"
                                                type="email"
                                                required
                                                className={inputClass}
                                            />
                                        </Field>
                                        <Field label="Peran" name="role" error={errors.role}>
                                            <select id="role" name="role" className={inputClass}>
                                                <option value="cashier">Kasir</option>
                                                <option value="operator">Operator</option>
                                            </select>
                                        </Field>
                                    </div>
                                    <Field label="Kata sandi" name="password" error={errors.password}>
                                        <input
                                            id="password"
                                            name="password"
                                            type="password"
                                            autoComplete="new-password"
                                            required
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Button type="submit" loading={processing} className="self-start">
                                        Tambah Staf
                                    </Button>
                                </>
                            )}
                        </Form>
                    </Card>
                )}
                <Card>
                    <CardHeader
                        title="Ganti Kata Sandi"
                        description="Perangkat lain yang masuk dengan akun ini akan dikeluarkan"
                    />
                    <Form
                        action="/settings/password"
                        method="post"
                        resetOnSuccess
                        resetOnError
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-3.5 p-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <Field
                                    label="Kata sandi saat ini"
                                    name="current_password"
                                    error={errors.current_password}
                                >
                                    <input
                                        id="current_password"
                                        name="current_password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <Field label="Kata sandi baru" name="new_password" error={errors.password}>
                                    <input
                                        id="new_password"
                                        name="password"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <Field
                                    label="Ulangi kata sandi baru"
                                    name="password_confirmation"
                                    error={errors.password_confirmation}
                                >
                                    <input
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <Button type="submit" loading={processing} className="self-start">
                                    Ganti Kata Sandi
                                </Button>
                            </>
                        )}
                    </Form>
                </Card>
                {is_owner && (
                    <Card>
                        <CardHeader
                            title="Tambah Cabang"
                            description="Data pesanan, layanan, dan stok tiap cabang terpisah"
                        />
                        <Form
                            action="/settings/branches"
                            method="post"
                            resetOnSuccess
                            options={{ preserveScroll: true }}
                            className="flex flex-col gap-3.5 p-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field label="Nama cabang" name="branch_name" error={errors.name}>
                                        <input
                                            id="branch_name"
                                            name="name"
                                            required
                                            minLength={2}
                                            maxLength={120}
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field label="Zona waktu" name="branch_timezone" error={errors.timezone}>
                                        <select
                                            id="branch_timezone"
                                            name="timezone"
                                            defaultValue={branch?.timezone}
                                            className={inputClass}
                                        >
                                            {timezones.map((zone) => (
                                                <option key={zone.value} value={zone.value}>
                                                    {zone.label}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Button type="submit" loading={processing} className="self-start">
                                        Tambah Cabang
                                    </Button>
                                </>
                            )}
                        </Form>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

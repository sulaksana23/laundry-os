import { Form, Link, router } from '@inertiajs/react';

import { Button, Card, CardHeader, EmptyState, Field, formatDateTime, inputClass } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import type { Customer, Order } from '@/types';

type Notification = {
    id: string;
    kind: string;
    status: string;
    recipient_phone: string;
    message: string;
    created_at: string;
    sent_at: string | null;
};

type Props = {
    order: Order;
    notifications: Notification[];
    customer: Customer | null;
};

const kindLabels: Record<string, string> = {
    ready_for_pickup: 'Siap diambil',
    status_update: 'Perubahan status',
    custom: 'Pesan khusus',
};

const statusLabels: Record<string, string> = {
    queued: 'Menunggu',
    sent: 'Terkirim',
    failed: 'Gagal',
};

export default function NotificationsIndex({ order, notifications, customer }: Props) {
    return (
        <AppLayout
            title="Notifikasi Pelanggan"
            description={`Pesanan ${order.id}`}
            actions={
                <Link href={`/orders/${order.id}`} className="text-[13px] text-muted hover:text-foreground">
                    ← Kembali ke pesanan
                </Link>
            }
        >
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader title="Riwayat Notifikasi WhatsApp" />
                    {notifications.length === 0 ? (
                        <EmptyState title="Belum ada notifikasi" description="Catat pesan yang dikirim ke pelanggan." />
                    ) : (
                        <ul className="divide-y divide-border text-[13px]">
                            {notifications.map((notification) => (
                                <li key={notification.id} className="flex flex-col gap-1 px-4 py-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium">
                                            {kindLabels[notification.kind] ?? notification.kind}
                                        </span>
                                        <span
                                            className={
                                                notification.status === 'sent'
                                                    ? 'text-success'
                                                    : notification.status === 'failed'
                                                      ? 'text-danger'
                                                      : 'text-warning'
                                            }
                                        >
                                            {statusLabels[notification.status] ?? notification.status}
                                        </span>
                                    </div>
                                    <p className="whitespace-pre-line text-muted">{notification.message}</p>
                                    <p className="text-[12px] text-muted">
                                        {notification.recipient_phone} · {formatDateTime(notification.created_at)}
                                        {notification.sent_at
                                            ? ` · terkirim ${formatDateTime(notification.sent_at)}`
                                            : ''}
                                    </p>
                                    {notification.status !== 'sent' && (
                                        <Button
                                            variant="secondary"
                                            className="mt-1 self-start"
                                            onClick={() =>
                                                router.post(
                                                    `/orders/${order.id}/notifications/${notification.id}`,
                                                    { status: 'sent' },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            Tandai Terkirim
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>

                <Card>
                    <CardHeader title="Catat Notifikasi" />
                    <Form
                        action={`/orders/${order.id}/notifications`}
                        method="post"
                        resetOnSuccess
                        className="flex flex-col gap-3.5 p-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <Field label="Jenis" name="kind" error={errors.kind}>
                                    <select id="kind" name="kind" className={inputClass}>
                                        <option value="ready_for_pickup">Siap diambil</option>
                                        <option value="status_update">Perubahan status</option>
                                        <option value="custom">Pesan khusus</option>
                                    </select>
                                </Field>
                                <Field label="Nomor tujuan" name="recipient_phone" error={errors.recipient_phone}>
                                    <input
                                        id="recipient_phone"
                                        name="recipient_phone"
                                        defaultValue={customer?.phone}
                                        required
                                        className={inputClass}
                                    />
                                </Field>
                                <Field label="Pesan" name="message" error={errors.message}>
                                    <textarea
                                        id="message"
                                        name="message"
                                        rows={3}
                                        required
                                        className={`${inputClass} h-auto py-1.5`}
                                    />
                                </Field>
                                <label className="flex items-center gap-2 text-[13px] text-muted">
                                    <input type="checkbox" name="mark_sent" value="1" className="size-3.5 rounded" />
                                    Tandai sudah terkirim
                                </label>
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

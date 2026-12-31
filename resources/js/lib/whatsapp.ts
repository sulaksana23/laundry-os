import { router } from '@inertiajs/react';

import { formatRupiah, orderStatusLabels } from '@/components/ui';
import type { Order } from '@/types';

/** Nomor lokal 08… menjadi 628… seperti yang diminta wa.me. */
function waNumber(phone: string) {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('62')) return digits;
    return `62${digits.replace(/^0/, '')}`;
}

/** Buka WhatsApp dengan pesan status pesanan, lalu simpan pesannya di riwayat. */
export function sendStatus(order: Order, customer: { name: string; phone: string }, branchName: string | null) {
    const remaining = order.amount - order.paid_amount;
    const branch = branchName ?? 'laundry kami';
    const message = [
        `Halo ${customer.name},`,
        order.status === 'ready'
            ? `cucian Anda di ${branch} sudah siap diambil.`
            : `status cucian Anda di ${branch}: ${orderStatusLabels[order.status]}.`,
        `Nomor pesanan: ${order.id}`,
        ...(order.status !== 'cancelled'
            ? [remaining > 0 ? `Sisa pembayaran: ${formatRupiah(remaining)}` : 'Pembayaran: lunas']
            : []),
        `Cek status: ${window.location.origin}/lacak?nomor=${encodeURIComponent(order.id)}`,
    ].join('\n');

    window.open(`https://wa.me/${waNumber(customer.phone)}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    // WhatsApp tidak memberi kabar balik, jadi catatannya menunggu ditandai terkirim oleh staf.
    router.post(
        `/orders/${order.id}/notifications`,
        {
            kind: order.status === 'ready' ? 'ready_for_pickup' : 'status_update',
            message,
            recipient_phone: customer.phone,
        },
        { preserveScroll: true },
    );
}

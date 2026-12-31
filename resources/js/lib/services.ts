import { formatQty } from '@/components/ui';
import type { ExtraSummaries, Order } from '@/types';

/** "Cuci Setrika, 3 kg" ditambah layanan lainnya bila ada. */
export function servicesText(order: Order, extras?: ExtraSummaries) {
    return [
        `${order.service_name_snapshot}, ${formatQty(order.quantity)} ${order.unit}`,
        ...(extras?.[order.id] ?? []).map((extra) => `${extra.name}, ${formatQty(extra.quantity)} ${extra.unit}`),
    ].join(' + ');
}

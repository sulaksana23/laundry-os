import { usePage } from '@inertiajs/react';

import type { SharedProps } from '@/types';

/** Hak akun yang sedang masuk. Server tetap memeriksanya sendiri; ini hanya untuk tampilan. */
export function useRole() {
    const role = usePage<SharedProps>().props.auth.user?.role;
    return { isOwner: role === 'owner', isDesk: role === 'owner' || role === 'cashier' };
}

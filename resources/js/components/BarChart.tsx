import { useState } from 'react';

import { cn, formatRupiah } from '@/components/ui';

type Bar = { label: string; detail: string; value: number };

const short = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

/** Batang satu seri. Nilainya muncul saat disorot atau difokus, dan ada tabelnya untuk pembaca layar. */
export default function BarChart({ bars, title }: { bars: Bar[]; title: string }) {
    const [active, setActive] = useState<number | null>(null);
    const peak = Math.max(...bars.map((bar) => bar.value), 0);
    const step = 10 ** Math.floor(Math.log10(Math.max(peak, 1)));
    const top = peak === 0 ? 1 : Math.ceil(peak / (step / 2)) * (step / 2);
    const every = Math.ceil(bars.length / 7);
    const focused = active === null ? null : bars[active];

    return (
        <figure className="p-4">
            <p className="mb-3 h-5 text-[13px] tabular-nums" aria-live="polite">
                {focused ? (
                    <>
                        <span className="text-muted">{focused.detail}</span>{' '}
                        <strong className="font-semibold">{formatRupiah(focused.value)}</strong>
                    </>
                ) : (
                    <span className="text-muted">Sentuh batang untuk melihat nilainya.</span>
                )}
            </p>
            <div className="flex gap-3" aria-hidden="true">
                <div className="flex h-52 flex-col justify-between text-right text-[11px] text-muted tabular-nums">
                    <span>{short.format(peak === 0 ? 0 : top)}</span>
                    <span>{peak === 0 ? '' : short.format(top / 2)}</span>
                    <span>0</span>
                </div>
                <div className="min-w-0 flex-1">
                    <div
                        className="relative flex h-52 items-end border-b border-border"
                        onMouseLeave={() => setActive(null)}
                    >
                        <span className="absolute inset-x-0 top-0 border-t border-dashed border-border" />
                        <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
                        {bars.map((bar, index) => (
                            <div
                                key={bar.detail}
                                onMouseEnter={() => setActive(index)}
                                onTouchStart={() => setActive(index)}
                                className="relative flex h-full min-w-0 flex-1 items-end justify-center px-px"
                            >
                                <span
                                    style={{
                                        height: `${(bar.value / top) * 100}%`,
                                        minHeight: bar.value > 0 ? 3 : 0,
                                    }}
                                    className={cn(
                                        'w-full max-w-7 rounded-t-[4px] bg-accent transition-opacity',
                                        active !== null && active !== index && 'opacity-40',
                                    )}
                                />
                            </div>
                        ))}
                    </div>
                    <div className="mt-1.5 flex text-[11px] text-muted">
                        {bars.map((bar, index) => (
                            <span key={bar.detail} className="relative h-4 min-w-0 flex-1">
                                {index % every === 0 && (
                                    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                                        {bar.label}
                                    </span>
                                )}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
            <table className="sr-only">
                <caption>{title}</caption>
                <tbody>
                    {bars.map((bar) => (
                        <tr key={bar.detail}>
                            <th scope="row">{bar.detail}</th>
                            <td>{formatRupiah(bar.value)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </figure>
    );
}

/** Peringkat dengan panjang batang sebanding nilainya. */
export function RankList({ rows, empty }: { rows: { name: string; orders: number; total: number }[]; empty: string }) {
    const peak = Math.max(...rows.map((row) => row.total), 1);

    if (rows.length === 0) return <p className="p-4 text-[13px] text-muted">{empty}</p>;

    return (
        <ul className="flex flex-col gap-3.5 p-4">
            {rows.map((row) => (
                <li key={row.name}>
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="truncate font-medium">{row.name || 'Tanpa nama'}</span>
                        <span className="shrink-0 tabular-nums">{formatRupiah(row.total)}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
                            <span
                                style={{ width: `${(row.total / peak) * 100}%` }}
                                className="block h-full rounded-full bg-accent"
                            />
                        </span>
                        <span className="w-20 text-right text-[12px] text-muted tabular-nums">
                            {row.orders} pesanan
                        </span>
                    </div>
                </li>
            ))}
        </ul>
    );
}

#!/bin/sh
# Entrypoint container: jalankan migrasi lalu serve.
# APP_KEY diturunkan otomatis oleh binary dari DATABASE_URL bila tidak diset.
set -e

# Migrasi dijalankan saat start. Kalau database belum siap, server tetap
# dicoba start supaya /up masih bisa dijawab.
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    # Dua container yang start bersamaan bisa berebut migrasi yang sama. Yang kalah
    # menunggu sebentar lalu mencoba lagi; saat itu migrasinya sudah tercatat.
    laundry-rust migrate --force \
        || { sleep 3; laundry-rust migrate --force; } \
        || echo "migrate gagal; lanjut start server" >&2
fi

exec laundry-rust serve

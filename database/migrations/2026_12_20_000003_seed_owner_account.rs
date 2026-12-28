use laravel::db::AnyTransaction;

/// Dulu membuat akun pemilik. Sengaja dikosongkan: data masuk tidak boleh disimpan di repo.
/// Berkasnya tetap ada agar cocok dengan riwayat migrasi database lama; pemilik baru
/// mendaftar lewat `/register`.
pub async fn migrate(_tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    Ok(())
}

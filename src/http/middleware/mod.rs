mod handle_inertia_requests;

use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::inertia;
use laravel::prelude::*;

pub use handle_inertia_requests::HandleInertiaRequests;

use crate::models::{User, UserRole};

/// Akun yang dinonaktifkan pemilik langsung keluar, bukan hanya ditolak saat login berikutnya.
#[middleware]
pub async fn ensure_active(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if request.user::<User>().await?.is_some_and(|user| !user.is_active) {
        auth.logout().await?;
        inertia::flash("error", "Akun Anda sudah dinonaktifkan. Hubungi pemilik usaha.")?;

        return Ok(Redirect::to("/login").into_response());
    }

    Ok(next.run(request).await)
}

/// Omzet, harga, dan pengaturan usaha: hanya pemilik.
#[middleware]
pub async fn owner_only(request: Request, next: Next) -> laravel::Result<Response> {
    if !request.user::<User>().await?.is_some_and(|user| user.is_owner()) {
        laravel::abort!(403, "Halaman ini hanya untuk pemilik.");
    }

    Ok(next.run(request).await)
}

/// Pelanggan dan uang: pemilik dan kasir, bukan operator.
#[middleware]
pub async fn front_desk(request: Request, next: Next) -> laravel::Result<Response> {
    if request
        .user::<User>()
        .await?
        .is_none_or(|user| user.role == UserRole::Operator)
    {
        laravel::abort!(403, "Halaman ini hanya untuk pemilik dan kasir.");
    }

    Ok(next.run(request).await)
}

use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::actions::branches;
use crate::actions::time::{DEFAULT_TIMEZONE, TIMEZONES};
use crate::models::{Branch, User, UserRole};

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
    #[validate(required, min_length(2), max_length(120), label = "nama usaha")]
    pub name: String,
    #[validate(max_length(30), label = "telepon")]
    pub phone: Option<String>,
    #[validate(max_length(120), label = "email")]
    pub email: Option<String>,
    #[validate(max_length(300), label = "alamat")]
    pub address: Option<String>,
    pub timezone: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreBranch {
    #[validate(required, min_length(2), max_length(120), label = "nama cabang")]
    pub name: String,
    pub timezone: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ChangePassword {
    #[validate(required, label = "kata sandi saat ini")]
    pub current_password: Password,
    #[validate(required, password, confirmed, label = "kata sandi baru")]
    pub password: Password,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreStaff {
    #[validate(required, min_length(2), max_length(100), label = "nama")]
    pub full_name: String,
    #[transform(lowercase)]
    #[validate(required, email, unique(User::email))]
    pub email: String,
    #[validate(required, password, label = "kata sandi")]
    pub password: Password,
    pub role: UserRole,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateStaff {
    pub role: UserRole,
    #[serde(default)]
    pub is_active: bool,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ResetStaffPassword {
    #[validate(required, password, label = "kata sandi baru")]
    pub password: Password,
}

#[laravel::input]
#[validate(authenticated)]
pub struct SwitchBranch {
    #[validate(required, label = "cabang")]
    pub branch_id: String,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let branch = Branch::query()
        .filter(Branch::id.eq(user.branch_id.clone()))
        .first()
        .await?;

    let staff = User::query()
        .filter(User::branch_id.eq(user.branch_id.clone()))
        .order_by(User::full_name.asc())
        .get()
        .await?;

    let branches: Vec<serde_json::Value> = branches::accessible(&user)
        .await?
        .into_iter()
        .map(|item| {
            serde_json::json!({ "id": item.id, "name": item.name, "active": item.id == user.branch_id })
        })
        .collect();
    let timezones: Vec<serde_json::Value> = TIMEZONES
        .iter()
        .map(|(value, label)| serde_json::json!({ "value": value, "label": label }))
        .collect();

    Ok(inertia::render(
        "Settings/Index",
        props! { branch, staff, branches, timezones, is_owner => user.is_owner() },
    ))
}

/// Pindah cabang aktif: cabang tujuan harus terdaftar sebagai akses akun ini.
pub async fn switch_branch(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<SwitchBranch>,
) -> laravel::Result<Redirect> {
    if input.branch_id == user.branch_id {
        return Ok(redirect!(index));
    }

    let allowed = branches::accessible(&user)
        .await?
        .iter()
        .any(|branch| branch.id == input.branch_id);

    if !allowed {
        inertia::flash("error", "Anda tidak memiliki akses ke cabang tersebut.")?;
        return Ok(redirect!(index));
    }

    // Cabang yang ditinggalkan tetap bisa dibuka lagi.
    branches::allow(&user, &user.branch_id).await?;
    laravel::model::update!(user {
        branch_id: input.branch_id.clone()
    })
    .await?;

    inertia::flash("toast", "Cabang aktif diganti.")?;

    Ok(redirect!(crate::http::handlers::dashboard::show, ()))
}

/// Ubah peran atau aktif/nonaktifkan staf.
pub async fn update_staff(
    Authenticated(user): Authenticated<User>,
    mut staff: User,
    Valid(input): Valid<UpdateStaff>,
) -> laravel::Result<Redirect> {
    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat mengubah staf.");
    }

    if staff.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    if staff.id == user.id {
        inertia::flash("error", "Tidak dapat mengubah akun sendiri.")?;
        return Ok(redirect!(index));
    }

    if input.role == UserRole::Owner {
        laravel::validation::invalid!(role => "Peran pemilik tidak dapat diberikan dari sini.");
    }

    laravel::model::update!(staff {
        role: input.role,
        is_active: input.is_active,
    })
    .await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "staff.updated",
        "user",
        &staff.id,
        serde_json::json!({ "role": input.role, "is_active": input.is_active }),
    )
    .await?;

    inertia::flash("toast", "Data staf diperbarui.")?;

    Ok(redirect!(index))
}

/// Tambah cabang baru milik pemilik ini. Akses ke cabang usaha lain tidak bisa diminta dari sini.
pub async fn store_branch(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<StoreBranch>,
) -> laravel::Result<Redirect> {
    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat menambah cabang.");
    }

    let timezone = timezone_or(input.timezone.as_deref(), DEFAULT_TIMEZONE);
    let branch = create!(Branch {
        id: laravel::str::uuid().to_string(),
        name: input.name.trim().to_owned(),
        timezone,
        phone: None::<String>,
        email: None::<String>,
        address: None::<String>,
    })
    .await?;
    branches::allow(&user, &branch.id).await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "branch.created",
        "branch",
        &branch.id,
        serde_json::json!({ "name": branch.name }),
    )
    .await?;

    inertia::flash("toast", format!("Cabang {} ditambahkan.", branch.name))?;

    Ok(redirect!(index))
}

/// Ganti kata sandi akun sendiri; sesi di perangkat lain dikeluarkan.
pub async fn update_password(
    auth: laravel::auth::Auth<User>,
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<ChangePassword>,
) -> laravel::Result<Redirect> {
    if auth
        .validate(&user.email, &input.current_password)
        .await?
        .is_none()
    {
        laravel::validation::invalid!(current_password => "Kata sandi saat ini salah.");
    }

    laravel::model::update!(user {
        password: input.password
    })
    .await?;
    auth.login(&user).await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "user.password_changed",
        "user",
        &user.id,
        serde_json::json!({}),
    )
    .await?;

    inertia::flash("toast", "Kata sandi diganti.")?;

    Ok(redirect!(index))
}

fn timezone_or(chosen: Option<&str>, fallback: &str) -> String {
    TIMEZONES
        .iter()
        .find(|(value, _)| Some(*value) == chosen)
        .map_or(fallback, |(value, _)| value)
        .to_owned()
}

pub async fn update_profile(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<UpdateProfile>,
) -> laravel::Result<Redirect> {
    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat mengubah profil usaha.");
    }

    let mut branch = Branch::query()
        .filter(Branch::id.eq(user.branch_id.clone()))
        .first_or_fail()
        .await?;
    let name = input.name.trim().to_owned();
    let timezone = timezone_or(input.timezone.as_deref(), &branch.timezone);

    update!(branch {
        name,
        timezone,
        phone: input.phone,
        email: input.email,
        address: input.address,
    })
    .await?;

    inertia::flash("toast", "Profil usaha diperbarui.")?;

    Ok(redirect!(index))
}

pub async fn store_staff(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<StoreStaff>,
) -> laravel::Result<Redirect> {
    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat menambah staf.");
    }

    if input.role == UserRole::Owner {
        laravel::validation::invalid!(role => "Peran pemilik tidak dapat dibuat dari sini.");
    }

    create!(User {
        id: laravel::str::uuid().to_string(),
        branch_id: user.branch_id.clone(),
        full_name: input.full_name.trim().to_owned(),
        email: input.email,
        password: input.password,
        remember_token: None::<laravel::auth::RememberToken>,
        role: input.role,
        is_active: true,
        session_version: 0,
    })
    .await?;

    inertia::flash("toast", "Staf berhasil ditambahkan.")?;

    Ok(redirect!(index))
}

/// Kata sandi baru untuk staf yang lupa. Akun pemilik hanya bisa diganti oleh orangnya sendiri.
pub async fn reset_staff_password(
    Authenticated(user): Authenticated<User>,
    mut staff: User,
    Valid(input): Valid<ResetStaffPassword>,
) -> laravel::Result<Redirect> {
    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat mengubah staf.");
    }
    if staff.branch_id != user.branch_id || staff.is_owner() {
        laravel::abort!(404);
    }

    update!(staff {
        password: input.password,
        remember_token: None::<laravel::auth::RememberToken>,
    })
    .await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "staff.password_reset",
        "user",
        &staff.id,
        serde_json::json!({}),
    )
    .await?;

    inertia::flash("toast", format!("Kata sandi {} diganti.", staff.full_name))?;

    Ok(redirect!(index))
}

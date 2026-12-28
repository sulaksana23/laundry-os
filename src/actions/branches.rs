use laravel::model::create;

use crate::models::{Branch, User, UserBranchAccess};

/// Cabang yang boleh dibuka akun ini: cabang aktif dan akses tambahannya.
pub async fn accessible(user: &User) -> laravel::Result<Vec<Branch>> {
    let mut ids: Vec<String> = UserBranchAccess::query()
        .filter(UserBranchAccess::user_id.eq(user.id.clone()))
        .get()
        .await?
        .into_iter()
        .map(|access| access.branch_id)
        .collect();
    ids.push(user.branch_id.clone());

    Branch::query()
        .filter(Branch::id.is_in(ids))
        .order_by(Branch::name.asc())
        .get()
        .await
}

/// Catat akses ke sebuah cabang, sekali saja.
pub async fn allow(user: &User, branch_id: &str) -> laravel::Result<()> {
    let exists = UserBranchAccess::query()
        .filter(UserBranchAccess::user_id.eq(user.id.clone()))
        .filter(UserBranchAccess::branch_id.eq(branch_id.to_owned()))
        .exists()
        .await?;

    if !exists {
        create!(UserBranchAccess {
            user_id: user.id.clone(),
            branch_id: branch_id.to_owned(),
        })
        .await?;
    }

    Ok(())
}

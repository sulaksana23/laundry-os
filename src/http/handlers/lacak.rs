use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};
use serde_json::{Value, json};

use crate::models::{Branch, Order, OrderStatusHistory};

#[laravel::input]
#[validate(anyone)]
pub struct TrackForm {
    #[validate(required, max_length(80), label = "nomor pesanan")]
    pub order_id: String,
}

#[laravel::query]
pub struct TrackQuery {
    /// Nomor dari tautan di pesan WhatsApp.
    pub nomor: Option<String>,
}

pub async fn show(Query(query): Query<TrackQuery>, request: Request) -> laravel::Result<Page> {
    let Some(searched) = query.nomor.filter(|nomor| !nomor.trim().is_empty()) else {
        return Ok(inertia::render("Lacak", props! { order => None::<Value> }));
    };
    if !allowed(&request.ip().to_string()).await? {
        laravel::abort!(429, "Terlalu banyak pencarian. Coba lagi dalam satu menit.");
    }

    result(searched).await
}

pub async fn track(form: ValidRequest<TrackForm>) -> laravel::Result<Page> {
    if !allowed(&form.request().ip().to_string()).await? {
        invalid!(order_id => "Terlalu banyak pencarian. Coba lagi dalam satu menit.");
    }

    result(form.order_id.clone()).await
}

/// Catat satu pencarian; `false` bila alamat ini sudah melewati batas per menit.
async fn allowed(ip: &str) -> laravel::Result<bool> {
    let key = format!("lacak:{ip}");
    let limit = || Limit::per_minute(20);
    if rate_limit::check(&key, limit()).await?.is_err() {
        return Ok(false);
    }
    rate_limit::hit(&key, limit()).await?;
    Ok(true)
}

async fn result(searched: String) -> laravel::Result<Page> {
    let searched: String = searched.trim().chars().take(80).collect();
    let order = Order::query()
        .filter(Order::id.eq(searched.clone()))
        .first()
        .await?;
    let order = match order {
        Some(order) => Some(public_view(&order).await?),
        None => None,
    };

    Ok(inertia::render("Lacak", props! { order, searched }))
}

/// Hanya yang boleh dilihat siapa pun yang memegang nomor pesanan: tanpa harga, pelanggan, dan catatan.
async fn public_view(order: &Order) -> laravel::Result<Value> {
    let branch = Branch::query()
        .filter(Branch::id.eq(order.branch_id.clone()))
        .first()
        .await?;
    let steps: Vec<Value> = OrderStatusHistory::query()
        .filter(OrderStatusHistory::order_id.eq(order.id.clone()))
        .order_by(OrderStatusHistory::changed_at.asc())
        .get()
        .await?
        .into_iter()
        .map(|step| json!({ "status": step.next_status, "at": step.changed_at }))
        .collect();

    let mut services = vec![order.service_name_snapshot.clone()];
    services.extend(
        crate::actions::order_lines::extras(&order.id)
            .await?
            .into_iter()
            .map(|extra| extra.service_name_snapshot),
    );

    Ok(json!({
        "id": order.id,
        "status": order.status,
        "service": services.join(", "),
        "due_at": order.due_at,
        "branch": branch.map(|branch| branch.name),
        "steps": steps,
    }))
}

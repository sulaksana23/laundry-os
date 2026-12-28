use laravel::inertia::{self, Page, props};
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

pub async fn show() -> Page {
    inertia::render("Lacak", props! { order => None::<Value> })
}

pub async fn track(form: ValidRequest<TrackForm>) -> laravel::Result<Page> {
    let key = format!("lacak:{}", form.request().ip());
    let limit = || Limit::per_minute(20);

    if rate_limit::check(&key, limit()).await?.is_err() {
        invalid!(order_id => "Terlalu banyak pencarian. Coba lagi dalam satu menit.");
    }
    rate_limit::hit(&key, limit()).await?;

    let searched = form.order_id.trim().to_owned();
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

    Ok(json!({
        "id": order.id,
        "status": order.status,
        "service": order.service_name_snapshot,
        "due_at": order.due_at,
        "branch": branch.map(|branch| branch.name),
        "steps": steps,
    }))
}

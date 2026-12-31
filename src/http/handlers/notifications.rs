use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{NotificationKind, NotificationStatus, Order, OrderNotification, User};

#[laravel::input]
#[validate(authenticated)]
pub struct StoreNotification {
    pub kind: NotificationKind,
    #[validate(required, min_length(1), max_length(1000), label = "pesan")]
    pub message: String,
    #[validate(required, min_length(8), max_length(30), label = "nomor tujuan")]
    pub recipient_phone: String,
    #[serde(default)]
    pub mark_sent: bool,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateNotification {
    pub status: NotificationStatus,
}

pub async fn index(Authenticated(user): Authenticated<User>, order: Order) -> laravel::Result<Page> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    let notifications = OrderNotification::query()
        .filter(OrderNotification::order_id.eq(order.id.clone()))
        .filter(OrderNotification::branch_id.eq(user.branch_id))
        .order_by(OrderNotification::created_at.desc())
        .limit(20)
        .get()
        .await?;

    let customer = crate::models::Customer::query()
        .filter(crate::models::Customer::id.eq(order.customer_id))
        .first()
        .await?;

    Ok(inertia::render(
        "Notifications/Index",
        props! { order, notifications, customer },
    ))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    order: Order,
    Valid(input): Valid<StoreNotification>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    let status = if input.mark_sent {
        NotificationStatus::Sent
    } else {
        NotificationStatus::Queued
    };

    create!(OrderNotification {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        order_id: order.id.clone(),
        channel: "whatsapp".to_owned(),
        kind: input.kind,
        status,
        recipient_phone: input.recipient_phone,
        message: input.message.chars().take(1000).collect::<String>(),
        actor_id: Some(user.id.clone()),
        sent_at: input.mark_sent.then(|| laravel::now().timestamp()),
    })
    .await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "order.notified",
        "order",
        &order.id,
        serde_json::json!({ "kind": input.kind, "status": status }),
    )
    .await?;

    inertia::flash("toast", "Catatan notifikasi disimpan.")?;

    Ok(Redirect::back())
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    order: Order,
    mut notification: OrderNotification,
    Valid(input): Valid<UpdateNotification>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id || notification.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    let sent_at = match input.status {
        NotificationStatus::Sent => Some(laravel::now().timestamp()),
        _ => notification.sent_at,
    };
    update!(notification {
        status: input.status,
        sent_at
    })
    .await?;

    inertia::flash("toast", "Status notifikasi diperbarui.")?;

    Ok(redirect!(index, order))
}

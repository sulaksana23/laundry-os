use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::time::ToSpan;
use serde_json::{Value, json};

use crate::actions::time::Clock;
use crate::models::{Customer, InventoryItem, Order, OrderStatus, User, UserRole};

/// Panjang grafik penerimaan.
const CHART_DAYS: i64 = 14;

const PIPELINE: [OrderStatus; 5] = [
    OrderStatus::Received,
    OrderStatus::Washing,
    OrderStatus::Drying,
    OrderStatus::Ironing,
    OrderStatus::Ready,
];

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let branch = user.branch_id.clone();
    let clock = Clock::of(&branch).await?;
    let zone = clock.timezone().to_owned();
    let today = clock.today();

    let totals = db::query!(
        "SELECT \
         COUNT(*) FILTER (WHERE status NOT IN ('completed', 'cancelled'))::bigint AS active, \
         COUNT(*) FILTER (WHERE (received_at AT TIME ZONE 'UTC' AT TIME ZONE {zone})::date = {today})::bigint AS today, \
         COUNT(*) FILTER (WHERE status <> 'cancelled' AND paid_amount < amount)::bigint AS unpaid, \
         COALESCE(SUM(amount - paid_amount) FILTER (WHERE status <> 'cancelled' AND paid_amount < amount), 0)::bigint AS receivable \
         FROM laundry_orders WHERE branch_id = {branch}"
    )
    .select()
    .await?;
    let total = |name: &str| totals[0].try_get::<i64>(name);

    let by_status = db::query!(
        "SELECT status, COUNT(*)::bigint AS total FROM laundry_orders WHERE branch_id = {branch} GROUP BY status"
    )
    .select()
    .await?;
    let mut pipeline = Vec::new();
    for status in PIPELINE {
        let key = json!(status);
        let mut count = 0;
        for row in &by_status {
            if key == json!(row.try_get::<String>("status")?) {
                count = row.try_get::<i64>("total")?;
            }
        }
        pipeline.push(json!({ "status": status, "count": count }));
    }

    let first_day = today - (CHART_DAYS - 1).days();
    let received = db::query!(
        "SELECT day::text AS day, SUM(amount)::bigint AS total FROM ( \
         SELECT (received_at AT TIME ZONE 'UTC' AT TIME ZONE {zone})::date AS day, amount \
         FROM laundry_payments WHERE branch_id = {branch}) AS paid \
         WHERE day >= {first_day} GROUP BY day"
    )
    .select()
    .await?;
    let mut chart = Vec::new();
    for offset in 0..CHART_DAYS {
        let day = (first_day + offset.days()).to_string();
        let mut amount = 0;
        for row in &received {
            if row.try_get::<String>("day")? == day {
                amount = row.try_get::<i64>("total")?;
            }
        }
        chart.push(json!({ "date": day, "total": amount }));
    }

    let since = today - 29.days();
    let top_services: Vec<Value> = db::query!(
        "SELECT name, COUNT(*)::bigint AS orders, SUM(total)::bigint AS total FROM ( \
         SELECT id, service_name_snapshot AS name, amount - COALESCE((SELECT SUM(extra.amount) \
         FROM laundry_order_extras AS extra WHERE extra.order_id = laundry_orders.id), 0) AS total \
         FROM laundry_orders WHERE branch_id = {branch} AND status <> 'cancelled' \
         AND (received_at AT TIME ZONE 'UTC' AT TIME ZONE {zone})::date >= {since} \
         UNION ALL SELECT o.id, extra.service_name_snapshot, extra.amount \
         FROM laundry_order_extras AS extra JOIN laundry_orders AS o ON o.id = extra.order_id \
         WHERE o.branch_id = {branch} AND o.status <> 'cancelled' \
         AND (o.received_at AT TIME ZONE 'UTC' AT TIME ZONE {zone})::date >= {since} \
         ) AS line GROUP BY name ORDER BY total DESC LIMIT 5"
    )
    .select()
    .await?
    .iter()
    .map(|row| {
        Ok(json!({
            "name": row.try_get::<String>("name")?,
            "orders": row.try_get::<i64>("orders")?,
            "total": row.try_get::<i64>("total")?,
        }))
    })
    .collect::<laravel::Result<_>>()?;

    // Yang harus dikejar lebih dulu: terlambat, lalu jatuh tempo hari ini.
    let due = Order::query()
        .filter(Order::branch_id.eq(branch.clone()))
        .filter(Order::status.ne(OrderStatus::Completed))
        .filter(Order::status.ne(OrderStatus::Cancelled))
        .filter(Order::due_at.le(today))
        .order_by(Order::due_at.asc())
        .limit(6)
        .get()
        .await?;
    let due_count = Order::query()
        .filter(Order::branch_id.eq(branch.clone()))
        .filter(Order::status.ne(OrderStatus::Completed))
        .filter(Order::status.ne(OrderStatus::Cancelled))
        .filter(Order::due_at.le(today))
        .count()
        .await?;

    let recent = Order::query()
        .filter(Order::branch_id.eq(branch.clone()))
        .order_by(Order::received_at.desc())
        .limit(8)
        .get()
        .await?;

    let customers = Customer::query()
        .filter(Customer::branch_id.eq(branch.clone()))
        .count()
        .await?;
    let names = super::orders::customers_of(due.iter().chain(&recent)).await?;

    let extras = crate::actions::order_lines::extras_of(due.iter().chain(&recent)).await?;
    // Siap sejak beberapa hari lalu tetapi belum diambil.
    let limit = today - super::orders::PICKUP_REMINDER_DAYS.days();
    let uncollected = db::query!(
        "SELECT COUNT(*)::bigint AS total FROM laundry_orders WHERE branch_id = {branch} AND status = 'ready' \
         AND (SELECT MAX(changed_at) AT TIME ZONE 'UTC' AT TIME ZONE {zone} FROM laundry_order_status_history AS step \
         WHERE step.order_id = laundry_orders.id AND step.next_status = 'ready')::date <= {limit}"
    )
    .select()
    .await?
    .first()
    .map_or(Ok(0), |row| row.try_get::<i64>("total"))?;

    let low_stock: Vec<InventoryItem> = InventoryItem::query()
        .filter(InventoryItem::branch_id.eq(branch))
        .filter(InventoryItem::quantity.le(InventoryItem::min_quantity))
        .order_by(InventoryItem::name.asc())
        .get()
        .await?;

    // Omzet hanya untuk pemilik; tagihan untuk pemilik dan kasir.
    let sees_bills = user.role != UserRole::Operator;

    Ok(inertia::render(
        "Dashboard",
        props! {
            today => today.to_string(),
            active_orders => total("active")?,
            today_orders => total("today")?,
            unpaid_orders => total("unpaid")?,
            receivable => sees_bills.then_some(total("receivable")?),
            uncollected,
            extras,
            customers,
            pipeline,
            chart => user.is_owner().then_some(chart),
            top_services => user.is_owner().then_some(top_services),
            due,
            due_count,
            recent,
            names,
            low_stock,
        },
    ))
}

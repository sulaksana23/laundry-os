use laravel::model::create;
use laravel::numeric::Decimal;
use laravel::validation::invalid;
use serde_json::{Map, Value, json};

use crate::models::{Order, OrderExtra, OrderUnit, Service, ServiceUnit};

/// Layanan tambahan satu pesanan, urut sesuai saat dicatat.
pub async fn extras(order_id: &str) -> laravel::Result<Vec<OrderExtra>> {
    OrderExtra::query()
        .filter(OrderExtra::order_id.eq(order_id.to_owned()))
        .order_by(OrderExtra::created_at.asc())
        .get()
        .await
}

/// Ringkasan layanan tambahan untuk daftar pesanan, dikunci dengan nomor pesanan.
pub async fn extras_of(orders: impl IntoIterator<Item = &Order>) -> laravel::Result<Value> {
    let ids: Vec<String> = orders.into_iter().map(|order| order.id.clone()).collect();
    let mut grouped = Map::new();
    for extra in OrderExtra::query()
        .filter(OrderExtra::order_id.is_in(ids))
        .order_by(OrderExtra::created_at.asc())
        .get()
        .await?
    {
        let line = json!({
            "name": extra.service_name_snapshot,
            "quantity": extra.quantity,
            "unit": extra.unit,
        });
        if let Some(lines) = grouped
            .entry(extra.order_id)
            .or_insert_with(|| json!([]))
            .as_array_mut()
        {
            lines.push(line);
        }
    }
    Ok(grouped.into())
}

/// Semua layanan pesanan sebagai (layanan, jumlah), untuk menghitung pemakaian bahan.
pub async fn lines(order: &Order) -> laravel::Result<Vec<(String, Decimal)>> {
    let mut lines = vec![(order.service_id.clone(), order.quantity.clone())];
    lines.extend(
        extras(&order.id)
            .await?
            .into_iter()
            .map(|extra| (extra.service_id, extra.quantity)),
    );
    Ok(lines)
}

pub fn unit_of(service: &Service) -> OrderUnit {
    match service.unit {
        ServiceUnit::Kg => OrderUnit::Kg,
        ServiceUnit::Pcs => OrderUnit::Pcs,
        ServiceUnit::Pasang => OrderUnit::Pasang,
    }
}

/// Layanan aktif milik cabang dengan jumlah yang sah, siap menjadi baris tambahan.
pub async fn checked(
    branch_id: &str,
    service_id: &str,
    quantity: &Decimal,
) -> laravel::Result<(Service, i64)> {
    let service = Service::query()
        .filter(Service::id.eq(service_id.to_owned()))
        .filter(Service::branch_id.eq(branch_id.to_owned()))
        .filter(Service::is_active.eq(true))
        .first()
        .await?;
    let Some(service) = service else {
        invalid!(extras => "Layanan tambahan tidak ditemukan di cabang ini.");
    };
    if *quantity <= Decimal::from(0) {
        invalid!(extras => "Jumlah layanan tambahan harus lebih dari 0.");
    }
    if service.unit != ServiceUnit::Kg && quantity.to_f64().unwrap_or(0.0).fract() != 0.0 {
        invalid!(extras => "Jumlah pcs atau pasang harus bilangan bulat.");
    }
    let amount = Order::total(quantity.clone(), service.price_per_unit, 0, 0, 0);
    Ok((service, amount))
}

pub async fn add(
    branch_id: &str,
    order_id: &str,
    service: &Service,
    quantity: Decimal,
    amount: i64,
) -> laravel::Result<()> {
    create!(OrderExtra {
        id: laravel::str::uuid(),
        branch_id: branch_id.to_owned(),
        order_id: order_id.to_owned(),
        service_id: service.id.clone(),
        service_name_snapshot: service.name.clone(),
        quantity,
        unit: unit_of(service),
        unit_price_snapshot: service.price_per_unit,
        amount,
    })
    .await?;
    Ok(())
}

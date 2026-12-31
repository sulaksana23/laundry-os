use laravel::model::model;
use laravel::numeric::Decimal;
use laravel::str::Uuid;
use laravel::time::Timestamp;

use crate::models::OrderUnit;

/// Layanan tambahan pada pesanan; layanan pertamanya ada di `Order` sendiri.
#[model(table = "laundry_order_extras")]
pub struct OrderExtra {
    #[key]
    pub id: Uuid,
    pub branch_id: String,
    pub order_id: String,
    pub service_id: String,
    pub service_name_snapshot: String,
    pub quantity: Decimal,
    pub unit: OrderUnit,
    pub unit_price_snapshot: i64,
    pub amount: i64,
    #[default]
    pub created_at: Timestamp,
}

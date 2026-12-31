use laravel::model::create;
use laravel::model::update;
use laravel::numeric::Decimal;
use serde_json::json;

use crate::models::{
    InventoryItem, InventoryMovement, MovementType, Order, OrderStatus, ServiceInventoryRecipe,
};

/// Kebutuhan bahan untuk satu tahap pesanan, dibulatkan ke atas ke 0,001 satuan.
pub fn required_quantity(per_unit: &Decimal, order_quantity: &Decimal) -> Decimal {
    let raw = per_unit.clone() * order_quantity.clone();
    // ceil ke 0,001: kalikan 1000, bulatkan ke atas, bagi lagi.
    let scaled = raw * Decimal::from(1000);
    let rounded = scaled.round(0);
    // round(0) bisa turun; untuk ke atas kita tambahkan 1 bila ada pecahan.
    let ceiled = if scaled > rounded.clone() {
        rounded + Decimal::from(1)
    } else {
        rounded
    };

    ceiled / Decimal::from(1000)
}

/// Kebutuhan bahan semua layanan pada satu tahap, digabung per bahan.
/// `None` bila ada bahan resep yang sudah tidak ada.
async fn needs(
    branch_id: &str,
    lines: &[(String, Decimal)],
    status: OrderStatus,
) -> laravel::Result<Option<Vec<(InventoryItem, Decimal)>>> {
    let recipes = ServiceInventoryRecipe::query()
        .filter(ServiceInventoryRecipe::branch_id.eq(branch_id.to_owned()))
        .filter(ServiceInventoryRecipe::consume_at_status.eq(status))
        .get()
        .await?;
    let mut needs: Vec<(InventoryItem, Decimal)> = Vec::new();

    for (service_id, quantity) in lines {
        for recipe in recipes
            .iter()
            .filter(|recipe| recipe.service_id == *service_id)
        {
            let needed = required_quantity(&recipe.quantity_per_service_unit, quantity);
            if let Some((_, total)) = needs.iter_mut().find(|(item, _)| item.id == recipe.item_id) {
                *total = total.clone() + needed;
                continue;
            }
            let Some(item) = InventoryItem::query()
                .filter(InventoryItem::id.eq(recipe.item_id))
                .filter(InventoryItem::branch_id.eq(branch_id.to_owned()))
                .first()
                .await?
            else {
                return Ok(None);
            };
            needs.push((item, needed));
        }
    }

    Ok(Some(needs))
}

/// Apakah stok cukup untuk seluruh resep pada tahap ini.
pub async fn can_consume(
    branch_id: &str,
    lines: &[(String, Decimal)],
    status: OrderStatus,
) -> laravel::Result<bool> {
    Ok(needs(branch_id, lines, status)
        .await?
        .is_some_and(|needs| needs.iter().all(|(item, needed)| item.quantity >= *needed)))
}

/// Kurangi stok dan catat mutasi pemakaian untuk satu tahap pesanan.
pub async fn consume_for_status(
    branch_id: &str,
    actor_id: &str,
    order: &Order,
    lines: &[(String, Decimal)],
    status: OrderStatus,
) -> laravel::Result<usize> {
    let mut consumed = 0;

    for (mut item, needed) in needs(branch_id, lines, status).await?.unwrap_or_default() {
        let remaining = item.quantity.clone() - needed.clone();

        update!(item {
            quantity: remaining
        })
        .await?;

        let needed_f64 = needed.to_f64().unwrap_or(0.0);
        let cost_amount = if item.cost_basis_confirmed {
            Some((needed_f64 * item.unit_price as f64).round() as i64)
        } else {
            None
        };

        create!(InventoryMovement {
            id: laravel::str::uuid(),
            branch_id: branch_id.to_owned(),
            item_id: item.id,
            movement_type: MovementType::Usage,
            quantity_delta: Decimal::from(0) - needed.clone(),
            note: format!(
                "Pemakaian otomatis · pesanan {} · tahap {}",
                order.id,
                status.label()
            ),
            actor_id: actor_id.to_owned(),
            cost_amount,
            order_id: Some(order.id.clone()),
        })
        .await?;

        crate::actions::audit::record(
            branch_id,
            actor_id,
            "inventory.auto_used",
            "inventory_item",
            &item.id.to_string(),
            json!({ "order_id": order.id, "status": status, "quantity_delta": needed_f64 }),
        )
        .await?;

        consumed += 1;
    }

    Ok(consumed)
}

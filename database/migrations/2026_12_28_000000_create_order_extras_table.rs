use laravel::db::AnyTransaction;

/// Layanan kedua dan seterusnya pada satu pesanan. Layanan pertama tetap di `laundry_orders`,
/// jadi pesanan lama tidak perlu diubah.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if tx.schema().has_table("laundry_order_extras").await? {
        return Ok(());
    }

    tx.schema()
        .create("laundry_order_extras", |table| {
            table.uuid("id").primary();
            table.string("branch_id").references("laundry_branches").cascade_on_delete();
            table.string("order_id").references("laundry_orders").cascade_on_delete();
            table.string("service_id").references("laundry_services");
            table.string("service_name_snapshot");
            table.decimal("quantity", 10, 3);
            table.string("unit");
            table.big_integer("unit_price_snapshot");
            table.big_integer("amount");
            table.timestamp("created_at").use_current();
            table.index(["order_id"]);
            table.index(["branch_id"]);
        })
        .await
}

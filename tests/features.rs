use app::models::{
    AuditEvent, Branch, Customer, Expense, InventoryItem, Order, OrderExtra, OrderNotification, OrderStatus, Payment,
    ReconciliationRow, Service, ServiceInventoryRecipe, ServiceUnit, User, UserRole,
};
use laravel::model::{create, update};
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::{Value, json};

const PASSWORD: &str = "Rahasia-Toko-1";

struct Shop {
    owner: User,
    service: Service,
    customer: Customer,
}

impl Shop {
    /// Satu usaha dengan pemilik, layanan 10.000/kg, dan satu pelanggan.
    async fn open(name: &str) -> laravel::Result<Self> {
        let branch = create!(Branch {
            id: name.to_owned(),
            name: name.to_owned(),
            timezone: "Asia/Makassar".to_owned(),
            phone: None::<String>,
            email: None::<String>,
            address: None::<String>,
        })
        .await?;
        let owner = staff(&branch.id, "pemilik", UserRole::Owner).await?;
        let service = create!(Service {
            id: format!("svc-{name}"),
            branch_id: branch.id.clone(),
            name: "Cuci Setrika".to_owned(),
            description: String::new(),
            unit: ServiceUnit::Kg,
            price_per_unit: 10_000,
            duration_minutes: 2880,
            is_active: true,
        })
        .await?;
        let customer = create!(Customer {
            id: laravel::str::uuid(),
            branch_id: branch.id.clone(),
            name: format!("Pelanggan {name}"),
            phone: "081200000001".to_owned(),
        })
        .await?;

        Ok(Self {
            owner,
            service,
            customer,
        })
    }

    async fn order(&self, app: &Application, changes: Value) -> laravel::Result<Order> {
        self.try_order(app, changes).await.assert_redirect();

        Order::query()
            .filter(Order::branch_id.eq(self.owner.branch_id.clone()))
            .order_by(Order::received_at.desc())
            .first_or_fail()
            .await
    }

    async fn try_order(&self, app: &Application, changes: Value) -> TestResponse {
        let mut body = json!({
            "customer_id": self.customer.id,
            "service_id": self.service.id,
            "quantity": "2.5",
            "due_at": "2030-01-02",
        });
        for (key, value) in changes.as_object().unwrap() {
            body[key] = value.clone();
        }

        app.post("/orders").acting_as(&self.owner).json(body).await
    }
}

async fn staff(branch_id: &str, name: &str, role: UserRole) -> laravel::Result<User> {
    create!(User {
        id: laravel::str::uuid().to_string(),
        branch_id: branch_id.to_owned(),
        full_name: name.to_owned(),
        email: format!("{name}@{branch_id}.test"),
        password: PASSWORD,
        remember_token: None::<laravel::auth::RememberToken>,
        role,
        is_active: true,
        session_version: 0,
    })
    .await
}

#[laravel::test]
async fn an_order_takes_a_new_customer_and_a_down_payment(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let order = shop
        .order(
            &app,
            json!({
                "customer_id": null, "customer_name": "Ayu", "customer_phone": "081234567890",
                "paid_now": 5000, "payment_method": "qris",
            }),
        )
        .await?;

    assert_eq!((order.amount, order.paid_amount), (25_000, 5_000));
    assert_eq!(order.id.len(), "ORD-261228-ABCDEF".len());
    let payment = Payment::query()
        .filter(Payment::order_id.eq(order.id.clone()))
        .first_or_fail()
        .await?;
    assert_eq!(payment.amount, 5_000);

    // Nomor yang sama dipakai lagi, bukan pelanggan kedua.
    shop.order(
        &app,
        json!({ "customer_id": null, "customer_name": "ayu", "customer_phone": "081234567890" }),
    )
    .await?;
    assert_eq!(Customer::query().count().await?, 2);

    Ok(())
}

#[laravel::test]
async fn a_bad_order_saves_nothing(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let other = Shop::open("dua").await?;

    for changes in [
        json!({ "customer_id": other.customer.id }),
        json!({ "service_id": other.service.id }),
        json!({ "quantity": "-1" }),
        json!({ "express_fee": -5000 }),
        json!({ "paid_now": 25_001 }),
        json!({ "customer_id": null, "customer_name": "Baru", "customer_phone": "12" }),
        json!({ "customer_id": null, "customer_name": "Orang Lain", "customer_phone": "081200000001" }),
    ] {
        shop.try_order(&app, changes).await.assert_unprocessable();
    }
    assert_eq!(Order::query().count().await?, 0);
    assert_eq!(Customer::query().count().await?, 2);

    Ok(())
}

#[laravel::test]
async fn tracking_shows_the_status_and_nothing_private(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let order = shop.order(&app, json!({ "internal_note": "RAHASIA" })).await?;

    let page = app.post("/lacak").form([("order_id", order.id.as_str())]).await;
    let page = page.assert_inertia();
    let shown = page.prop("order").unwrap();
    assert_eq!(shown["status"], "received");
    assert_eq!(shown["steps"].as_array().unwrap().len(), 1);
    let mut keys: Vec<&String> = shown.as_object().unwrap().keys().collect();
    keys.sort();
    assert_eq!(keys, ["branch", "due_at", "id", "service", "status", "steps"]);

    Ok(())
}

#[laravel::test]
async fn refunds_never_exceed_what_was_paid(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let order = shop.order(&app, json!({ "paid_now": 20_000 })).await?;
    let refund = |amount: i64| {
        app.post(format!("/orders/{}/refunds", order.id))
            .acting_as(&shop.owner)
            .json(json!({ "amount": amount, "reason": "Batal cuci", "method": "cash" }))
    };

    refund(1_000).await.assert_unprocessable();
    app.post(format!("/orders/{}/cancel", order.id))
        .acting_as(&shop.owner)
        .json(json!({ "reason": "Pelanggan batal" }))
        .await
        .assert_redirect();
    refund(15_000).await.assert_redirect();
    refund(6_000).await.assert_unprocessable();
    refund(5_000).await.assert_redirect();

    let event = AuditEvent::query()
        .filter(AuditEvent::action.eq("order.cancelled"))
        .first_or_fail()
        .await?;
    assert_eq!(event.metadata["reason"], "Pelanggan batal");

    // Uang tunai masuk 20.000 dan keluar 20.000 pada hari yang sama.
    let page = app.get("/finance").acting_as(&shop.owner).await;
    let page = page.assert_inertia();
    assert_eq!(page.prop("cash_out").unwrap(), &json!(20_000));
    assert_eq!(page.prop("expected_cash").unwrap(), &json!(0));

    let page = app.get("/reports").acting_as(&shop.owner).await;
    let page = page.assert_inertia();
    let report = page.prop("report").unwrap();
    assert_eq!(
        (&report["received"], &report["refunded"], &report["net"]),
        (&json!(20_000), &json!(20_000), &json!(0))
    );
    assert_eq!(report["gross"], 0);

    Ok(())
}

#[laravel::test]
async fn another_business_stays_out_of_reach(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let other = Shop::open("dua").await?;
    let theirs = other.order(&app, json!({})).await?;

    for url in [format!("/orders/{}", theirs.id), format!("/orders/{}/print", theirs.id)] {
        app.get(url).acting_as(&shop.owner).await.assert_not_found();
    }

    // Jalan lama untuk memberi diri sendiri akses ke cabang mana pun sudah tidak ada.
    app.post("/settings/branch-access")
        .acting_as(&shop.owner)
        .json(json!({ "branch_id": "dua" }))
        .await
        .assert_not_found();
    app.post("/settings/branch")
        .acting_as(&shop.owner)
        .json(json!({ "branch_id": "dua" }))
        .await;
    let owner = User::query()
        .filter(User::id.eq(shop.owner.id.clone()))
        .first_or_fail()
        .await?;
    assert_eq!(owner.branch_id, "satu");

    let mine = shop.order(&app, json!({})).await?;
    app.post(format!("/orders/{}/transfer", mine.id))
        .acting_as(&shop.owner)
        .json(json!({ "to_branch_id": "dua" }))
        .await;
    let mine = Order::query().filter(Order::id.eq(mine.id)).first_or_fail().await?;
    assert_eq!(mine.branch_id, "satu");

    let page = app.get("/transfers").acting_as(&shop.owner).await;
    assert_eq!(
        page.assert_inertia()
            .prop("branches")
            .unwrap()
            .as_array()
            .unwrap()
            .len(),
        1
    );

    Ok(())
}

#[laravel::test]
async fn an_owner_adds_a_branch_and_can_come_back(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    app.post("/settings/branches")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Cabang Dua", "timezone": "Asia/Jakarta" }))
        .await
        .assert_redirect();
    let branch = Branch::query()
        .filter(Branch::name.eq("Cabang Dua"))
        .first_or_fail()
        .await?;
    assert_eq!(branch.timezone, "Asia/Jakarta");

    for id in [branch.id.as_str(), "satu"] {
        let owner = User::query()
            .filter(User::id.eq(shop.owner.id.clone()))
            .first_or_fail()
            .await?;
        app.post("/settings/branch")
            .acting_as(&owner)
            .json(json!({ "branch_id": id }))
            .await;
        let owner = User::query()
            .filter(User::id.eq(shop.owner.id.clone()))
            .first_or_fail()
            .await?;
        assert_eq!(owner.branch_id, id);
    }

    app.post("/settings/profile")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Nama Baru", "timezone": "Asia/Jayapura" }))
        .await
        .assert_redirect();
    let branch = Branch::query().filter(Branch::id.eq("satu")).first_or_fail().await?;
    assert_eq!(
        (branch.name.as_str(), branch.timezone.as_str()),
        ("Nama Baru", "Asia/Jayapura")
    );

    let cashier = staff("satu", "kasir", UserRole::Cashier).await?;
    app.post("/settings/branches")
        .acting_as(&cashier)
        .json(json!({ "name": "Liar" }))
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn the_password_changes_only_with_the_current_one(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let change = |current: &str| {
        app.post("/settings/password").acting_as(&shop.owner).json(json!({
            "current_password": current, "password": "Kata-Sandi-Baru-9", "password_confirmation": "Kata-Sandi-Baru-9",
        }))
    };
    change("salah").await.assert_unprocessable();
    change(PASSWORD).await.assert_redirect();

    let login = |password: &'static str| {
        app.post("/login")
            .form([("email", "pemilik@satu.test"), ("password", password)])
    };
    login(PASSWORD).await.assert_guest();
    login("Kata-Sandi-Baru-9").await.assert_authenticated();

    Ok(())
}

#[laravel::test]
async fn a_deactivated_account_is_signed_out(app: Application) -> laravel::Result<()> {
    Shop::open("satu").await?;
    let mut cashier = staff("satu", "kasir", UserRole::Cashier).await?;
    app.get("/orders").acting_as(&cashier).await.assert_ok();

    update!(cashier { is_active: false }).await?;
    app.get("/orders")
        .acting_as(&cashier)
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn the_dashboard_and_board_count_the_branch(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let other = Shop::open("dua").await?;
    other.order(&app, json!({ "paid_now": 9_000 })).await?;
    let order = shop.order(&app, json!({ "paid_now": 5_000 })).await?;
    shop.order(&app, json!({ "due_at": "2020-01-01" })).await?;
    app.post(format!("/orders/{}/status", order.id))
        .acting_as(&shop.owner)
        .await
        .assert_redirect();

    let page = app.get("/").acting_as(&shop.owner).await;
    let page = page.assert_inertia();
    for (key, value) in [
        ("active_orders", 2),
        ("today_orders", 2),
        ("unpaid_orders", 2),
        ("receivable", 45_000),
        ("due_count", 1),
    ] {
        assert_eq!(page.prop(key).unwrap(), &json!(value), "{key}");
    }
    let chart = page.prop("chart").unwrap().as_array().unwrap();
    assert_eq!((chart.len(), &chart[13]["total"]), (14, &json!(5_000)));
    assert_eq!(
        page.prop("pipeline").unwrap()[1],
        json!({ "status": "washing", "count": 1 })
    );
    assert_eq!(page.prop("top_services").unwrap()[0]["orders"], 2);

    let board = app.get("/orders/board").acting_as(&shop.owner).await;
    assert_eq!(
        board.assert_inertia().prop("orders").unwrap().as_array().unwrap().len(),
        2
    );

    let found = app.get("/orders?search=pelanggan%20satu").acting_as(&shop.owner).await;
    assert_eq!(
        found.assert_inertia().prop("orders").unwrap()["data"]
            .as_array()
            .unwrap()
            .len(),
        2
    );

    Ok(())
}

#[laravel::test]
async fn a_whatsapp_message_is_kept_with_its_time(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let order = shop.order(&app, json!({})).await?;
    app.post(format!("/orders/{}/notifications", order.id))
        .acting_as(&shop.owner)
        .json(json!({ "kind": "ready_for_pickup", "message": "Siap", "recipient_phone": "081200000001", "mark_sent": true }))
        .await
        .assert_redirect();
    assert!(OrderNotification::query().first_or_fail().await?.sent_at.is_some());
    assert_eq!(order.status, OrderStatus::Received);

    Ok(())
}

#[laravel::test]
async fn diagnostics_stay_closed(app: Application) {
    app.get("/diag").await.assert_not_found();
    app.get("/diag?token=").await.assert_not_found();
}

#[laravel::test]
async fn stock_keeps_its_decimals(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("stok").await?;
    app.post("/inventory")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Deterjen", "category": "Bahan", "unit": "kg", "quantity": "6.5" }))
        .await
        .assert_redirect();
    let item = InventoryItem::query().first_or_fail().await?;
    let url = format!("/inventory/{}/movements", item.id);

    for (kind, delta) in [("purchase", "1.25"), ("usage", "-0.5")] {
        app.post(&url)
            .acting_as(&shop.owner)
            .json(json!({ "movement_type": kind, "quantity_delta": delta, "note": "uji stok" }))
            .await
            .assert_redirect();
    }
    let stock = InventoryItem::query().first_or_fail().await?.quantity;
    assert_eq!(stock, "7.25".parse().unwrap());

    app.post(&url)
        .acting_as(&shop.owner)
        .json(json!({ "movement_type": "usage", "quantity_delta": "-7.3", "note": "uji stok" }))
        .await;
    let stock = InventoryItem::query().first_or_fail().await?.quantity;
    assert_eq!(stock, "7.25".parse().unwrap());
    Ok(())
}

#[laravel::test]
async fn editing_a_service_refuses_a_negative_price(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("harga").await?;
    let edit = async |price: i64| {
        app.post(format!("/services/{}", shop.service.id))
            .acting_as(&shop.owner)
            .json(json!({
                "name": "Cuci Setrika", "unit": "kg", "price_per_unit": price,
                "duration_minutes": 1440, "is_active": true,
            }))
            .await;
        Service::query().first_or_fail().await
    };

    assert_eq!(edit(-1).await?.price_per_unit, 10_000);
    assert_eq!(edit(12_000).await?.price_per_unit, 12_000);

    app.post("/services")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Cuci Setrika", "unit": "kg", "price_per_unit": 1 }))
        .await;
    assert_eq!(Service::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn a_statement_row_is_matched_to_its_payment(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("mutasi").await?;
    shop.order(&app, json!({ "paid_now": 25_000, "payment_method": "transfer" }))
        .await?;
    app.post("/finance/reconciliation")
        .acting_as(&shop.owner)
        .json(json!({ "csv": "tanggal,nominal,metode,referensi\n2026-12-20,25000,transfer,TRX-1" }))
        .await
        .assert_redirect();
    let row = ReconciliationRow::query().first_or_fail().await?;
    let payment = Payment::query().first_or_fail().await?;

    app.post(format!("/finance/reconciliation/{}/match", row.id))
        .acting_as(&shop.owner)
        .json(json!({ "payment_id": payment.id }))
        .await
        .assert_redirect();
    let row = ReconciliationRow::query().first_or_fail().await?;
    assert_eq!(row.matched_payment_id, Some(payment.id));

    app.get("/finance/reconciliation")
        .acting_as(&shop.owner)
        .await
        .assert_ok();
    Ok(())
}

#[laravel::test]
async fn an_owner_changes_a_staff_role_and_marks_a_message_sent(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("staf").await?;
    let member = staff("staf", "kasir", UserRole::Cashier).await?;
    app.post(format!("/settings/staff/{}", member.id))
        .acting_as(&shop.owner)
        .json(json!({ "role": "operator", "is_active": false }))
        .await
        .assert_redirect();
    let member = User::query().filter(User::id.eq(member.id)).first_or_fail().await?;
    assert_eq!((member.role, member.is_active), (UserRole::Operator, false));

    let order = shop.order(&app, json!({})).await?;
    let url = format!("/orders/{}/notifications", order.id);
    app.post(&url)
        .acting_as(&shop.owner)
        .json(json!({ "kind": "custom", "message": "Halo", "recipient_phone": "081200000001" }))
        .await
        .assert_redirect();
    let note = OrderNotification::query().first_or_fail().await?;
    assert!(note.sent_at.is_none());
    app.post(format!("{url}/{}", note.id))
        .acting_as(&shop.owner)
        .json(json!({ "status": "sent" }))
        .await
        .assert_redirect();
    assert!(OrderNotification::query().first_or_fail().await?.sent_at.is_some());
    Ok(())
}

#[laravel::test]
async fn pieces_are_whole_and_stock_names_are_unique(app: Application) -> laravel::Result<()> {
    let mut shop = Shop::open("bulat").await?;
    let service = &mut shop.service;
    update!(service { unit: ServiceUnit::Pcs }).await?;
    shop.try_order(&app, json!({ "quantity": "2.5" })).await;
    assert_eq!(Order::query().count().await?, 0);
    shop.order(&app, json!({ "quantity": "2" })).await?;

    for _ in 0..2 {
        app.post("/inventory")
            .acting_as(&shop.owner)
            .json(json!({ "name": "Hanger", "category": "Bahan", "unit": "pcs", "quantity": "5" }))
            .await;
    }
    let item = InventoryItem::query().first_or_fail().await?;
    assert_eq!(InventoryItem::query().count().await?, 1);

    let recipe = json!({
        "service_id": shop.service.id, "item_id": item.id,
        "consume_at_status": "washing", "quantity_per_service_unit": "1",
    });
    for _ in 0..2 {
        app.post("/recipes").acting_as(&shop.owner).json(recipe.clone()).await;
    }
    assert_eq!(ServiceInventoryRecipe::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn an_order_is_corrected_without_losing_its_price(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("ubah").await?;
    let other = Shop::open("lain").await?;
    let order = shop.order(&app, json!({ "paid_now": 15_000 })).await?;
    let mut service = shop.service.clone();
    update!(service { price_per_unit: 99_000 }).await?;

    let edit = async |who: &User, quantity: &str, discount: i64| {
        app.post(format!("/orders/{}", order.id))
            .acting_as(who)
            .json(json!({
                "quantity": quantity, "due_at": "2030-02-03", "express_fee": 5_000,
                "delivery_fee": 0, "discount_amount": discount, "internal_note": "noda",
            }))
            .await;
        Order::query()
            .filter(Order::id.eq(order.id.clone()))
            .first_or_fail()
            .await
    };

    assert_eq!(edit(&other.owner, "3", 0).await?.amount, 25_000);
    let changed = edit(&shop.owner, "3", 0).await?;
    assert_eq!((changed.amount, changed.internal_note.as_str()), (35_000, "noda"));
    // Total tidak boleh turun di bawah uang yang sudah diterima.
    assert_eq!(edit(&shop.owner, "3", 30_000).await?.amount, 35_000);

    app.post(format!("/orders/{}/status", order.id))
        .acting_as(&shop.owner)
        .await
        .assert_redirect();
    assert_eq!(edit(&shop.owner, "1.5", 0).await?.amount, 35_000);
    assert_eq!(edit(&shop.owner, "3", 1_000).await?.amount, 34_000);
    Ok(())
}

#[laravel::test]
async fn a_customer_and_an_item_are_corrected_in_their_own_branch(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("satu").await?;
    let other = Shop::open("dua").await?;
    let taken = create!(Customer {
        id: laravel::str::uuid(),
        branch_id: "satu".to_owned(),
        name: "Budi".to_owned(),
        phone: "081200000002".to_owned(),
    })
    .await?;
    let rename = async |who: &User, phone: &str| {
        app.post(format!("/customers/{}", shop.customer.id))
            .acting_as(who)
            .json(json!({ "name": "Nama Baru", "phone": phone }))
            .await;
        Customer::query()
            .filter(Customer::id.eq(shop.customer.id))
            .first_or_fail()
            .await
    };
    assert_eq!(rename(&other.owner, "081200000009").await?.phone, "081200000001");
    assert_eq!(rename(&shop.owner, &taken.phone).await?.phone, "081200000001");
    assert_eq!(rename(&shop.owner, "081200000009").await?.name, "Nama Baru");

    app.post("/inventory")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Pewangi", "category": "Bahan", "unit": "liter", "quantity": "4.5" }))
        .await;
    let item = InventoryItem::query().first_or_fail().await?;
    app.post(format!("/inventory/{}", item.id))
        .acting_as(&shop.owner)
        .json(json!({ "name": "Pewangi", "category": "Cuci", "min_quantity": "1.5", "unit_price": 20_000 }))
        .await
        .assert_redirect();
    let item = InventoryItem::query().first_or_fail().await?;
    assert_eq!(item.quantity, "4.5".parse().unwrap());
    assert_eq!((item.min_quantity, item.unit_price), ("1.5".parse().unwrap(), 20_000));
    Ok(())
}

#[laravel::test]
async fn only_the_owner_deletes_and_the_audit_log_remembers(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("hapus").await?;
    let cashier = staff("hapus", "kasir", UserRole::Cashier).await?;
    app.post("/finance/expenses")
        .acting_as(&shop.owner)
        .json(json!({ "description": "Gas", "category": "Operasional", "amount": 1000, "method": "cash", "incurred_at": "2026-12-20" }))
        .await
        .assert_redirect();
    let url = format!(
        "/finance/expenses/{}/delete",
        Expense::query().first_or_fail().await?.id
    );
    app.post(&url).acting_as(&cashier).await;
    assert_eq!(Expense::query().count().await?, 1);
    app.post(&url).acting_as(&shop.owner).await.assert_redirect();
    assert_eq!(Expense::query().count().await?, 0);
    let event = AuditEvent::query().first_or_fail().await?;
    assert_eq!(event.action, "expense.deleted");

    app.post("/inventory")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Hanger", "category": "Bahan", "unit": "pcs" }))
        .await;
    let item = InventoryItem::query().first_or_fail().await?;
    app.post("/recipes")
        .acting_as(&shop.owner)
        .json(json!({
            "service_id": shop.service.id, "item_id": item.id,
            "consume_at_status": "washing", "quantity_per_service_unit": "1",
        }))
        .await;
    let recipe = ServiceInventoryRecipe::query().first_or_fail().await?;
    app.post(format!("/recipes/{}/delete", recipe.id))
        .acting_as(&shop.owner)
        .await
        .assert_redirect();
    assert_eq!(ServiceInventoryRecipe::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn an_owner_resets_a_staff_password_but_not_another_owner(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("sandi").await?;
    let cashier = staff("sandi", "kasir", UserRole::Cashier).await?;
    let partner = staff("sandi", "rekan", UserRole::Owner).await?;
    let reset = async |who: &User, target: &User| {
        app.post(format!("/settings/staff/{}/password", target.id))
            .acting_as(who)
            .json(json!({ "password": "Sandi-Baru-77" }))
            .await
    };
    reset(&cashier, &shop.owner).await;
    reset(&shop.owner, &partner).await.assert_not_found();
    reset(&shop.owner, &cashier).await.assert_redirect();
    app.post("/login")
        .json(json!({ "email": cashier.email, "password": "Sandi-Baru-77" }))
        .await
        .assert_redirect_to("/");
    Ok(())
}

#[laravel::test]
async fn a_tracking_link_opens_the_order(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("tautan").await?;
    let order = shop.order(&app, json!({ "internal_note": "RAHASIA" })).await?;
    let page = app.get(format!("/lacak?nomor={}", order.id)).await;
    let page = page.assert_inertia();
    let shown = page.prop("order").unwrap();
    assert_eq!(shown["id"], order.id.as_str());
    assert!(!shown.to_string().contains("RAHASIA"));
    Ok(())
}

#[laravel::test]
async fn each_role_opens_only_its_own_pages(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("peran").await?;
    let cashier = staff("peran", "kasir", UserRole::Cashier).await?;
    let operator = staff("peran", "operator", UserRole::Operator).await?;
    let order = shop.order(&app, json!({ "paid_now": 5_000 })).await?;

    let everyone = ["/", "/orders", "/orders/board", "/services", "/inventory", "/settings"];
    let desk = ["/orders/new", "/orders/pickup", "/customers", "/finance", "/transfers"];
    let owner = [
        "/reports",
        "/reports/export",
        "/recipes",
        "/audit",
        "/license",
        "/settings/backup",
        "/settings/backup/export",
        "/finance/reconciliation",
        "/orders/import",
        "/orders/export",
        "/customers/import",
        "/customers/export",
    ];
    for (user, level) in [(&operator, 0), (&cashier, 1), (&shop.owner, 2)] {
        for (needed, pages) in [(0, &everyone[..]), (1, &desk[..]), (2, &owner[..])] {
            for page in pages {
                let response = app.get(*page).acting_as(user).await;
                if level >= needed {
                    response.assert_ok();
                } else {
                    response.assert_forbidden();
                }
            }
        }
    }

    // Tamu tetap diarahkan ke halaman masuk, bukan diberi 403.
    app.get("/reports").await.assert_redirect();

    // Harga dan refund hanya pemilik; pembayaran tidak untuk operator.
    let price =
        json!({ "name": "Murah", "description": "", "unit": "kg", "price_per_unit": 1, "duration_minutes": 60 });
    app.post("/services")
        .acting_as(&cashier)
        .json(price)
        .await
        .assert_forbidden();
    app.post(format!("/orders/{}/refunds", order.id))
        .acting_as(&cashier)
        .json(json!({}))
        .await
        .assert_forbidden();
    let pay = json!({ "amount": 1_000, "method": "cash" });
    let url = format!("/orders/{}/payments", order.id);
    app.post(&url)
        .acting_as(&operator)
        .json(pay.clone())
        .await
        .assert_forbidden();
    app.post(&url).acting_as(&cashier).json(pay).await.assert_redirect();
    assert_eq!(
        (Service::query().count().await?, Payment::query().count().await?),
        (1, 2)
    );

    // Operator tetap bisa memajukan cucian.
    app.post(format!("/orders/{}/status", order.id))
        .acting_as(&operator)
        .await
        .assert_redirect();
    let moved = Order::query().first_or_fail().await?;
    assert_eq!(moved.status, OrderStatus::Washing);

    // Omzet tidak ikut terkirim ke peramban staf.
    for (user, bills) in [(&operator, false), (&cashier, true)] {
        let page = app.get("/").acting_as(user).await;
        let page = page.assert_inertia();
        assert!(page.prop("chart").is_none_or(Value::is_null));
        assert!(page.prop("top_services").is_none_or(Value::is_null));
        assert_eq!(page.prop("receivable").is_some_and(Value::is_number), bills);
    }
    Ok(())
}

async fn second_service(branch: &str, price: i64) -> laravel::Result<Service> {
    create!(Service {
        id: format!("bed-{branch}"),
        branch_id: branch.to_owned(),
        name: "Bed Cover".to_owned(),
        description: String::new(),
        unit: ServiceUnit::Pcs,
        price_per_unit: price,
        duration_minutes: 2880,
        is_active: true,
    })
    .await
}

#[laravel::test]
async fn one_order_holds_several_services(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("banyak").await?;
    let other = Shop::open("lain").await?;
    let bed = second_service("banyak", 30_000).await?;
    let extra = |service: &str, quantity: &str| json!({ "extras": [{ "service_id": service, "quantity": quantity }] });

    for bad in [
        extra(&other.service.id, "1"),
        extra(&bed.id, "0"),
        extra(&bed.id, "1.5"),
    ] {
        shop.try_order(&app, bad).await.assert_unprocessable();
    }
    assert_eq!(Order::query().count().await?, 0);

    let mut body = extra(&bed.id, "2");
    body["discount_amount"] = json!(5_000);
    let order = shop.order(&app, body).await?;
    assert_eq!(order.amount, 25_000 + 60_000 - 5_000);

    let print = app
        .get(format!("/orders/{}/print", order.id))
        .acting_as(&shop.owner)
        .await;
    assert_eq!(print.assert_inertia().prop("extras").unwrap()[0]["amount"], 60_000);
    let page = app.get(format!("/lacak?nomor={}", order.id)).await;
    assert_eq!(
        page.assert_inertia().prop("order").unwrap()["service"],
        "Cuci Setrika, Bed Cover"
    );

    // Pendapatan terbagi ke layanannya masing-masing, jumlahnya tetap sama.
    let page = app.get("/").acting_as(&shop.owner).await;
    let ranked = page.assert_inertia().prop("top_services").unwrap().clone();
    assert_eq!(
        (&ranked[0]["name"], &ranked[0]["total"]),
        (&json!("Bed Cover"), &json!(60_000))
    );
    assert_eq!(ranked[1]["total"], 20_000);

    // Mengubah jumlah tidak menghilangkan layanan tambahan dari total.
    app.post(format!("/orders/{}", order.id))
        .acting_as(&shop.owner)
        .json(json!({
            "quantity": "3", "due_at": "2030-01-02", "express_fee": 0, "delivery_fee": 0,
            "discount_amount": 0, "internal_note": "",
        }))
        .await
        .assert_redirect();
    let total = async || -> laravel::Result<i64> { Ok(Order::query().first_or_fail().await?.amount) };
    assert_eq!(total().await?, 90_000);

    let url = format!("/orders/{}/extras", order.id);
    let line = json!({ "service_id": bed.id, "quantity": "1" });
    app.post(&url)
        .acting_as(&other.owner)
        .json(line.clone())
        .await
        .assert_not_found();
    app.post(&url)
        .acting_as(&shop.owner)
        .json(line.clone())
        .await
        .assert_redirect();
    assert_eq!(total().await?, 120_000);

    // Baris terakhir tidak bisa dihapus bila uang yang masuk sudah lebih besar dari sisanya.
    app.post(format!("/orders/{}/payments", order.id))
        .acting_as(&shop.owner)
        .json(json!({ "amount": 100_000, "method": "cash" }))
        .await
        .assert_redirect();
    let first = OrderExtra::query()
        .order_by(OrderExtra::created_at.asc())
        .first_or_fail()
        .await?;
    app.post(format!("{url}/{}/delete", first.id))
        .acting_as(&shop.owner)
        .await;
    assert_eq!((total().await?, OrderExtra::query().count().await?), (120_000, 2));

    // Setelah diproses, isinya terkunci.
    app.post(format!("/orders/{}/status", order.id))
        .acting_as(&shop.owner)
        .await
        .assert_redirect();
    app.post(&url)
        .acting_as(&shop.owner)
        .json(line)
        .await
        .assert_unprocessable();
    assert_eq!(total().await?, 120_000);
    Ok(())
}

#[laravel::test]
async fn an_extra_service_is_removed_before_washing(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("kurang").await?;
    let bed = second_service("kurang", 30_000).await?;
    let order = shop
        .order(&app, json!({ "extras": [{ "service_id": bed.id, "quantity": "1" }] }))
        .await?;
    let extra = OrderExtra::query().first_or_fail().await?;
    app.post(format!("/orders/{}/extras/{}/delete", order.id, extra.id))
        .acting_as(&shop.owner)
        .await
        .assert_redirect();
    assert_eq!(Order::query().first_or_fail().await?.amount, 25_000);
    assert_eq!(OrderExtra::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn stock_covers_every_service_of_the_order(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("bahan").await?;
    let bed = second_service("bahan", 30_000).await?;
    app.post("/inventory")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Deterjen", "category": "Bahan", "unit": "liter", "quantity": "4" }))
        .await
        .assert_redirect();
    let item = InventoryItem::query().first_or_fail().await?;
    for service in [&shop.service.id, &bed.id] {
        app.post("/recipes")
            .acting_as(&shop.owner)
            .json(json!({
                "service_id": service, "item_id": item.id,
                "consume_at_status": "washing", "quantity_per_service_unit": "1",
            }))
            .await
            .assert_redirect();
    }

    // 2,5 kg + 2 pcs butuh 4,5 liter: masing-masing cukup, tetapi jumlahnya tidak.
    let order = shop
        .order(&app, json!({ "extras": [{ "service_id": bed.id, "quantity": "2" }] }))
        .await?;
    let url = format!("/orders/{}/status", order.id);
    app.post(&url).acting_as(&shop.owner).await;
    assert_eq!(Order::query().first_or_fail().await?.status, OrderStatus::Received);

    app.post(format!("/inventory/{}/movements", item.id))
        .acting_as(&shop.owner)
        .json(json!({ "movement_type": "purchase", "quantity_delta": "1", "note": "beli lagi" }))
        .await
        .assert_redirect();
    app.post(&url).acting_as(&shop.owner).await.assert_redirect();
    assert_eq!(Order::query().first_or_fail().await?.status, OrderStatus::Washing);
    assert_eq!(
        InventoryItem::query().first_or_fail().await?.quantity,
        "0.5".parse().unwrap()
    );
    Ok(())
}

#[laravel::test]
async fn laundry_left_behind_is_listed_longest_first(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("ambil").await?;
    let fresh = shop.order(&app, json!({})).await?;
    let old = shop.order(&app, json!({})).await?;
    shop.order(&app, json!({})).await?;
    for order in [&fresh, &old] {
        for _ in 0..4 {
            app.post(format!("/orders/{}/status", order.id))
                .acting_as(&shop.owner)
                .await
                .assert_redirect();
        }
    }
    let id = old.id.clone();
    laravel::db::query!(
        "UPDATE laundry_order_status_history SET changed_at = changed_at - INTERVAL '5 days' WHERE order_id = {id}"
    )
    .update()
    .await?;

    let page = app.get("/orders/pickup").acting_as(&shop.owner).await;
    let rows = page.assert_inertia().prop("rows").unwrap().as_array().unwrap().clone();
    let seen: Vec<_> = rows
        .iter()
        .map(|row| (row["order"]["id"].as_str().unwrap(), row["days"].as_i64().unwrap()))
        .collect();
    assert_eq!(seen, [(old.id.as_str(), 5), (fresh.id.as_str(), 0)]);
    assert!(rows[0]["reminded_at"].is_null());

    let page = app.get("/").acting_as(&shop.owner).await;
    assert_eq!(page.assert_inertia().prop("uncollected").unwrap(), 1);

    app.post(format!("/orders/{}/notifications", old.id))
        .acting_as(&shop.owner)
        .json(json!({ "kind": "ready_for_pickup", "message": "Sudah siap", "recipient_phone": "081200000001" }))
        .await
        .assert_redirect();
    let page = app.get("/orders/pickup").acting_as(&shop.owner).await;
    assert!(page.assert_inertia().prop("rows").unwrap()[0]["reminded_at"].is_string());
    Ok(())
}

#[laravel::test]
async fn a_backup_brings_everything_back(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("cadang").await?;
    let bed = second_service("cadang", 30_000).await?;
    shop.order(
        &app,
        json!({
            "extras": [{ "service_id": bed.id, "quantity": "2" }], "paid_now": 25_000, "payment_method": "transfer",
        }),
    )
    .await?;
    app.post("/inventory")
        .acting_as(&shop.owner)
        .json(json!({ "name": "Deterjen", "category": "Bahan", "unit": "kg", "quantity": "6.5" }))
        .await
        .assert_redirect();
    let item = InventoryItem::query().first_or_fail().await?;
    app.post(format!("/inventory/{}/movements", item.id))
        .acting_as(&shop.owner)
        .json(json!({ "movement_type": "purchase", "quantity_delta": "1.25", "cost_amount": 20_000, "note": "beli" }))
        .await
        .assert_redirect();
    app.post("/finance/reconciliation")
        .acting_as(&shop.owner)
        .json(json!({ "csv": "tanggal,nominal,metode,referensi\n2026-12-20,25000,transfer,TRX-1" }))
        .await
        .assert_redirect();
    let row = ReconciliationRow::query().first_or_fail().await?;
    let payment = Payment::query().first_or_fail().await?;
    app.post(format!("/finance/reconciliation/{}/match", row.id))
        .acting_as(&shop.owner)
        .json(json!({ "payment_id": payment.id }))
        .await
        .assert_redirect();

    let export = async || app.get("/settings/backup/export").acting_as(&shop.owner).await.json();
    let before = export().await;
    for part in [
        "orders",
        "orderExtras",
        "inventoryMovements",
        "reconciliationRows",
        "payments",
    ] {
        assert!(!before["tables"][part].as_array().unwrap().is_empty(), "{part}");
    }

    let restore = async |backup: &Value| {
        app.post("/settings/backup/restore")
            .acting_as(&shop.owner)
            .json(json!({ "backup": backup.to_string() }))
            .await
    };
    // Berkas yang terpotong atau milik cabang lain tidak boleh menyentuh data.
    let mut broken = before.clone();
    broken["tables"].as_object_mut().unwrap().remove("orders");
    restore(&broken).await.assert_unprocessable();
    let mut foreign = before.clone();
    foreign["branch"]["id"] = json!("cabang-lain");
    restore(&foreign).await.assert_unprocessable();

    shop.order(&app, json!({})).await?;
    restore(&before).await.assert_redirect();
    let after = export().await;
    for (part, rows) in before["tables"].as_object().unwrap() {
        let sorted = |rows: &Value| {
            let mut rows: Vec<String> = rows.as_array().unwrap().iter().map(Value::to_string).collect();
            rows.sort();
            rows
        };
        assert_eq!(sorted(rows), sorted(&after["tables"][part]), "{part}");
    }
    Ok(())
}

#[laravel::test]
async fn a_receipt_has_a_qr_only_when_customers_can_open_it(app: Application) -> laravel::Result<()> {
    let shop = Shop::open("nota").await?;
    let order = shop.order(&app, json!({})).await?;
    let url = format!("/orders/{}/print", order.id);
    let page = app
        .get(&url)
        .header("host", "laundry-contoh.vercel.app")
        .acting_as(&shop.owner)
        .await;
    assert!(
        page.assert_inertia()
            .prop("qr")
            .unwrap()
            .as_str()
            .unwrap()
            .contains("<svg")
    );
    let page = app
        .get(&url)
        .header("host", "localhost:8002")
        .acting_as(&shop.owner)
        .await;
    assert!(page.assert_inertia().prop("qr").is_none_or(Value::is_null));
    Ok(())
}

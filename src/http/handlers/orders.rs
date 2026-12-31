use laravel::auth::Authenticated;
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::time::civil::Date;
use laravel::validation::invalid;
use serde_json::{Value, json};

use crate::actions::time::Clock;
use crate::actions::{audit, branches, order_lines, order_number, tracking_qr};

use crate::models::{
    Branch, Customer, NotificationKind, Order, OrderExtra, OrderNotification, OrderRefund,
    OrderStatus, OrderStatusHistory, OrderUnit, Payment, PaymentMethod, Service, User, UserRole,
    can_transition,
};

#[laravel::query]
#[derive(serde::Serialize)]
pub struct OrderFilters {
    pub search: Option<String>,
    pub status: Option<OrderStatus>,
    /// Filter jatuh tempo: `today` atau `overdue`, dihitung dari tanggal lokal cabang.
    pub due: Option<String>,
    /// Filter pembayaran: `unpaid` atau `paid`.
    pub payment: Option<String>,
}

/// Batas layanan tambahan per pesanan, supaya nota tetap terbaca.
const MAX_EXTRAS: usize = 10;

/// Cucian yang siap selama ini dianggap perlu diingatkan.
pub const PICKUP_REMINDER_DAYS: i64 = 3;

#[laravel::input]
#[validate(authenticated)]
pub struct ExtraLine {
    #[validate(required, label = "layanan")]
    pub service_id: String,
    #[validate(required, label = "jumlah")]
    pub quantity: Decimal,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreOrder {
    /// Pelanggan terdaftar; kosong bila pelanggan baru diisi lewat nama dan nomor.
    pub customer_id: Option<laravel::str::Uuid>,
    #[validate(max_length(120), label = "nama pelanggan")]
    pub customer_name: Option<String>,
    #[validate(max_length(30), label = "nomor telepon")]
    pub customer_phone: Option<String>,
    #[validate(required, label = "layanan")]
    pub service_id: String,
    #[validate(required, label = "jumlah")]
    pub quantity: Decimal,
    #[validate(required, label = "tanggal selesai")]
    pub due_at: Date,
    #[serde(default)]
    pub express_fee: i64,
    #[serde(default)]
    pub delivery_fee: i64,
    #[serde(default)]
    pub discount_amount: i64,
    #[validate(max_length(500), label = "catatan internal")]
    pub internal_note: Option<String>,
    /// Uang yang dibayar saat cucian diterima.
    #[serde(default)]
    pub paid_now: i64,
    #[serde(default)]
    pub payment_method: PaymentMethod,
    #[serde(default)]
    pub extras: Vec<ExtraLine>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateOrder {
    #[validate(required, label = "jumlah")]
    pub quantity: Decimal,
    #[validate(required, label = "tanggal selesai")]
    pub due_at: Date,
    #[serde(default)]
    pub express_fee: i64,
    #[serde(default)]
    pub delivery_fee: i64,
    #[serde(default)]
    pub discount_amount: i64,
    #[validate(max_length(500), label = "catatan internal")]
    pub internal_note: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct RecordPayment {
    #[validate(required, label = "nominal")]
    pub amount: i64,
    pub method: PaymentMethod,
}

#[laravel::input]
#[validate(authenticated)]
pub struct RefundOrder {
    #[validate(required, label = "nominal")]
    pub amount: i64,
    #[validate(required, min_length(3), max_length(300), label = "alasan")]
    pub reason: String,
    pub method: PaymentMethod,
}

#[laravel::input]
#[validate(authenticated)]
pub struct CancelOrder {
    #[validate(required, min_length(3), max_length(300), label = "alasan")]
    pub reason: String,
}

/// Nama dan nomor pelanggan dari sekumpulan pesanan, dikunci dengan id pelanggannya.
pub async fn customers_of(orders: impl IntoIterator<Item = &Order>) -> laravel::Result<Value> {
    let ids: Vec<_> = orders.into_iter().map(|order| order.customer_id).collect();
    let customers = Customer::query()
        .filter(Customer::id.is_in(ids))
        .get()
        .await?;

    Ok(customers
        .into_iter()
        .map(|customer| {
            (
                customer.id.to_string(),
                json!({ "name": customer.name, "phone": customer.phone }),
            )
        })
        .collect::<serde_json::Map<_, _>>()
        .into())
}

/// Id pelanggan cabang yang nama atau nomornya cocok dengan kata kunci.
async fn matching_customers(
    branch_id: &str,
    term: &str,
) -> laravel::Result<Vec<laravel::str::Uuid>> {
    Ok(Customer::query()
        .filter(Customer::branch_id.eq(branch_id.to_owned()))
        .filter(db::any([
            Customer::name.contains(term),
            Customer::phone.contains(term),
        ]))
        .limit(200)
        .get()
        .await?
        .into_iter()
        .map(|customer| customer.id)
        .collect())
}

async fn refunded(order_id: &str) -> laravel::Result<i64> {
    Ok(OrderRefund::query()
        .filter(OrderRefund::order_id.eq(order_id.to_owned()))
        .get()
        .await?
        .iter()
        .map(|refund| refund.amount)
        .sum())
}

pub async fn create(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let today = Clock::of(&user.branch_id).await?.today().to_string();
    let customers = Customer::query()
        .filter(Customer::branch_id.eq(user.branch_id.clone()))
        .order_by(Customer::name.asc())
        .get()
        .await?;

    let services = Service::query()
        .filter(Service::branch_id.eq(user.branch_id))
        .filter(Service::is_active.eq(true))
        .order_by(Service::name.asc())
        .get()
        .await?;

    Ok(inertia::render(
        "Orders/New",
        props! { customers, services, today },
    ))
}

pub async fn index(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<OrderFilters>,
) -> laravel::Result<Page> {
    let today = Clock::of(&user.branch_id).await?.today();
    let search = match filters
        .search
        .as_deref()
        .map(str::trim)
        .filter(|term| !term.is_empty())
    {
        Some(term) => Some(db::any([
            Order::id.contains(term),
            Order::customer_id.is_in(matching_customers(&user.branch_id, term).await?),
        ])),
        None => None,
    };

    let mut query = Order::query()
        .filter(Order::branch_id.eq(user.branch_id.clone()))
        .filter(search)
        .filter(filters.status.map(|status| Order::status.eq(status)));

    match filters.due.as_deref() {
        Some("today") => {
            query = query
                .filter(Order::status.ne(OrderStatus::Completed))
                .filter(Order::status.ne(OrderStatus::Cancelled))
                .filter(Order::due_at.eq(today));
        }
        Some("overdue") => {
            query = query
                .filter(Order::status.ne(OrderStatus::Completed))
                .filter(Order::status.ne(OrderStatus::Cancelled))
                .filter(Order::due_at.lt(today));
        }
        _ => {}
    }

    // Filter pembayaran memakai ekspresi kolom: paid_amount < amount atau >= amount.
    let orders = match filters.payment.as_deref() {
        Some("unpaid") => query
            .filter(Order::status.ne(OrderStatus::Cancelled))
            .filter(Order::paid_amount.lt(Order::amount))
            .order_by(Order::received_at.desc())
            .paginate(20)
            .await?
            .appends(&filters),
        Some("paid") => query
            .filter(Order::status.ne(OrderStatus::Cancelled))
            .filter(Order::paid_amount.ge(Order::amount))
            .order_by(Order::received_at.desc())
            .paginate(20)
            .await?
            .appends(&filters),
        _ => query
            .order_by(Order::received_at.desc())
            .paginate(20)
            .await?
            .appends(&filters),
    };

    let names = customers_of(orders.items()).await?;
    let extras = order_lines::extras_of(orders.items()).await?;

    Ok(inertia::render(
        "Orders/Index",
        props! { orders, filters, names, extras, today => today.to_string() },
    ))
}

/// Papan produksi: semua pesanan yang belum diserahkan, dikelompokkan per tahap di layar.
pub async fn board(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let orders = Order::query()
        .filter(Order::branch_id.eq(user.branch_id.clone()))
        .filter(Order::status.ne(OrderStatus::Completed))
        .filter(Order::status.ne(OrderStatus::Cancelled))
        .order_by(Order::due_at.asc())
        .limit(300)
        .get()
        .await?;
    let names = customers_of(&orders).await?;
    let extras = order_lines::extras_of(&orders).await?;
    let today = Clock::of(&user.branch_id).await?.today().to_string();

    Ok(inertia::render(
        "Orders/Board",
        props! { orders, names, extras, today },
    ))
}

/// Nota 80 mm untuk dicetak dari browser.
pub async fn print(
    Authenticated(user): Authenticated<User>,
    order: Order,
    request: Request,
) -> laravel::Result<Page> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    let qr = tracking_qr::for_order(&request, &order.id);
    let extras = order_lines::extras(&order.id).await?;
    let branch = Branch::query()
        .filter(Branch::id.eq(order.branch_id.clone()))
        .first_or_fail()
        .await?;
    let customer = Customer::query()
        .filter(Customer::id.eq(order.customer_id))
        .first()
        .await?;
    let payments = Payment::query()
        .filter(Payment::order_id.eq(order.id.clone()))
        .order_by(Payment::received_at.asc())
        .get()
        .await?;

    Ok(inertia::render(
        "Orders/Print",
        props! { order, extras, branch, customer, payments, qr },
    ))
}

pub async fn show(Authenticated(user): Authenticated<User>, order: Order) -> laravel::Result<Page> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    // Pilihan layanan tambahan hanya perlu selama cucian belum diproses.
    let services = match order.status {
        OrderStatus::Received => {
            Service::query()
                .filter(Service::branch_id.eq(user.branch_id.clone()))
                .filter(Service::is_active.eq(true))
                .order_by(Service::name.asc())
                .get()
                .await?
        }
        _ => Vec::new(),
    };
    let extras = order_lines::extras(&order.id).await?;
    let history = OrderStatusHistory::query()
        .filter(OrderStatusHistory::order_id.eq(order.id.clone()))
        .order_by(OrderStatusHistory::changed_at.desc())
        .get()
        .await?;

    let payments = Payment::query()
        .filter(Payment::order_id.eq(order.id.clone()))
        .order_by(Payment::received_at.desc())
        .get()
        .await?;

    let refunds = OrderRefund::query()
        .filter(OrderRefund::order_id.eq(order.id.clone()))
        .order_by(OrderRefund::created_at.desc())
        .get()
        .await?;
    let customer = Customer::query()
        .filter(Customer::id.eq(order.customer_id))
        .first()
        .await?;
    let branches = branches::accessible(&user).await?;
    let branch_name = branches
        .iter()
        .find(|branch| branch.id == user.branch_id)
        .map(|branch| branch.name.clone());
    let destinations: Vec<Value> = branches
        .iter()
        .filter(|branch| branch.id != user.branch_id)
        .map(|branch| json!({ "id": branch.id, "name": branch.name }))
        .collect();

    Ok(inertia::render(
        "Orders/Show",
        props! {
            order,
            extras,
            services,
            history,
            payments,
            refunds,
            customer,
            branch_name,
            destinations,
            is_owner => user.is_owner(),
        },
    ))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<StoreOrder>,
) -> laravel::Result<Redirect> {
    let service = Service::query()
        .filter(Service::id.eq(input.service_id.clone()))
        .filter(Service::branch_id.eq(user.branch_id.clone()))
        .first()
        .await?;

    let Some(service) = service else {
        invalid!(service_id => "Layanan tidak ditemukan di cabang ini.");
    };

    let quantity = input.quantity.clone();

    if quantity <= Decimal::from(0) {
        invalid!(quantity => "Jumlah harus lebih dari 0.");
    }
    if service.unit != crate::models::ServiceUnit::Kg
        && quantity.to_f64().unwrap_or(0.0).fract() != 0.0
    {
        invalid!(quantity => "Jumlah pcs atau pasang harus bilangan bulat.");
    }

    if [input.express_fee, input.delivery_fee, input.discount_amount]
        .iter()
        .any(|fee| *fee < 0)
    {
        invalid!(discount_amount => "Biaya dan diskon tidak boleh negatif.");
    }

    if input.extras.len() > MAX_EXTRAS {
        invalid!(extras => format!("Maksimal {MAX_EXTRAS} layanan tambahan per pesanan."));
    }
    let mut extras = Vec::new();
    for line in &input.extras {
        let (service, amount) =
            order_lines::checked(&user.branch_id, &line.service_id, &line.quantity).await?;
        extras.push((service, line.quantity.clone(), amount));
    }
    let extras_total: i64 = extras.iter().map(|(_, _, amount)| amount).sum();

    if !Order::discount_allowed(
        quantity.clone(),
        service.price_per_unit,
        input.express_fee + extras_total,
        input.delivery_fee,
        input.discount_amount,
    ) {
        invalid!(discount_amount => "Diskon melebihi subtotal dan biaya tambahan.");
    }

    let amount = Order::total(
        quantity.clone(),
        service.price_per_unit,
        input.express_fee + extras_total,
        input.delivery_fee,
        input.discount_amount,
    );

    let unit = order_lines::unit_of(&service);

    let weight_kg = if unit == OrderUnit::Kg {
        quantity.clone()
    } else {
        Decimal::from(0)
    };

    if input.paid_now < 0 || input.paid_now > amount {
        invalid!(paid_now => "Pembayaran harus antara 0 dan total tagihan.");
    }

    let order_id = order_number::new(Clock::of(&user.branch_id).await?.today());

    // Pelanggan baru, pesanan, dan uang mukanya tersimpan bersama atau tidak sama sekali.
    let order = db::transaction(async |_| {
        let customer_id = customer_for(&user, &input).await?;
        let order = create!(Order {
            id: order_id,
            branch_id: user.branch_id.clone(),
            customer_id,
            service_id: service.id.clone(),
            service_name_snapshot: service.name.clone(),
            weight_kg,
            quantity,
            unit,
            unit_price_snapshot: service.price_per_unit,
            amount,
            paid_amount: input.paid_now,
            express_fee: input.express_fee,
            delivery_fee: input.delivery_fee,
            discount_amount: input.discount_amount,
            internal_note: input.internal_note.clone().unwrap_or_default(),
            status: OrderStatus::Received,
            due_at: input.due_at,
        })
        .await?;

        for (service, quantity, amount) in extras {
            order_lines::add(&user.branch_id, &order.id, &service, quantity, amount).await?;
        }

        create!(OrderStatusHistory {
            id: laravel::str::uuid(),
            branch_id: user.branch_id.clone(),
            order_id: order.id.clone(),
            previous_status: None::<OrderStatus>,
            next_status: OrderStatus::Received,
            actor_id: user.id.clone(),
        })
        .await?;

        if input.paid_now > 0 {
            create!(Payment {
                id: laravel::str::uuid(),
                branch_id: user.branch_id.clone(),
                order_id: order.id.clone(),
                amount: input.paid_now,
                method: input.payment_method,
                actor_id: user.id.clone(),
            })
            .await?;
        }

        Ok(order)
    })
    .await?;

    inertia::flash("toast", "Pesanan berhasil dibuat.")?;

    Ok(redirect!(show, order))
}

/// Pelanggan pesanan baru: yang dipilih, yang nomornya sudah terdaftar, atau dibuat baru.
async fn customer_for(user: &User, input: &StoreOrder) -> laravel::Result<laravel::str::Uuid> {
    let branch = || Customer::query().filter(Customer::branch_id.eq(user.branch_id.clone()));

    if let Some(id) = input.customer_id {
        let Some(customer) = branch().filter(Customer::id.eq(id)).first().await? else {
            invalid!(customer_id => "Pelanggan tidak ditemukan di cabang ini.");
        };
        return Ok(customer.id);
    }

    let name = input
        .customer_name
        .as_deref()
        .unwrap_or_default()
        .trim()
        .to_owned();
    let phone = input
        .customer_phone
        .as_deref()
        .unwrap_or_default()
        .trim()
        .to_owned();

    if name.chars().count() < 2 {
        invalid!(customer_name => "Pilih pelanggan atau isi nama pelanggan baru.");
    }
    if phone.chars().count() < 8 {
        invalid!(customer_phone => "Isi nomor telepon pelanggan, minimal 8 angka.");
    }

    if let Some(customer) = branch()
        .filter(Customer::phone.eq(phone.clone()))
        .first()
        .await?
    {
        if customer.name.to_lowercase() != name.to_lowercase() {
            invalid!(customer_phone => format!("Nomor ini sudah terdaftar atas nama {}.", customer.name));
        }
        return Ok(customer.id);
    }

    Ok(create!(Customer {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        name,
        phone,
    })
    .await?
    .id)
}

/// Betulkan pesanan yang belum selesai. Harga satuannya tetap harga saat cucian diterima.
pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
    Valid(input): Valid<UpdateOrder>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }
    if order.status.is_terminal() {
        inertia::flash(
            "error",
            "Pesanan yang sudah selesai atau dibatalkan tidak bisa diubah.",
        )?;
        return Ok(redirect!(show, order));
    }

    // Setelah dicuci, bahan sudah dipotong menurut jumlah lama.
    if input.quantity != order.quantity && order.status != OrderStatus::Received {
        invalid!(quantity => "Jumlah hanya bisa diubah sebelum cucian diproses.");
    }
    if input.quantity <= Decimal::from(0) {
        invalid!(quantity => "Jumlah harus lebih dari 0.");
    }
    if input.quantity != order.quantity
        && order.unit != OrderUnit::Kg
        && input.quantity.to_f64().unwrap_or(0.0).fract() != 0.0
    {
        invalid!(quantity => "Jumlah pcs atau pasang harus bilangan bulat.");
    }
    if input.express_fee < 0 || input.delivery_fee < 0 {
        invalid!(express_fee => "Biaya tidak boleh negatif.");
    }
    let extras_total = extras_total(&order.id).await?;
    if !Order::discount_allowed(
        input.quantity.clone(),
        order.unit_price_snapshot,
        input.express_fee + extras_total,
        input.delivery_fee,
        input.discount_amount,
    ) {
        invalid!(discount_amount => "Diskon harus antara 0 dan subtotal ditambah biaya.");
    }

    let amount = Order::total(
        input.quantity.clone(),
        order.unit_price_snapshot,
        input.express_fee + extras_total,
        input.delivery_fee,
        input.discount_amount,
    );
    if amount < order.paid_amount {
        invalid!(discount_amount => "Total baru lebih kecil dari uang yang sudah dibayar.");
    }

    let before =
        json!({ "amount": order.amount, "quantity": order.quantity, "due_at": order.due_at });
    let weight_kg = if order.unit == OrderUnit::Kg {
        input.quantity.clone()
    } else {
        Decimal::from(0)
    };
    update!(order {
        quantity: input.quantity,
        weight_kg,
        due_at: input.due_at,
        express_fee: input.express_fee,
        delivery_fee: input.delivery_fee,
        discount_amount: input.discount_amount,
        internal_note: input.internal_note.unwrap_or_default(),
        amount,
    })
    .await?;

    audit::record(
        &user.branch_id,
        &user.id,
        "order.updated",
        "order",
        &order.id,
        json!({
            "from": before,
            "to": { "amount": order.amount, "quantity": order.quantity, "due_at": order.due_at },
        }),
    )
    .await?;

    inertia::flash("toast", "Pesanan diperbarui.")?;

    Ok(redirect!(show, order))
}

async fn extras_total(order_id: &str) -> laravel::Result<i64> {
    Ok(order_lines::extras(order_id)
        .await?
        .iter()
        .map(|extra| extra.amount)
        .sum())
}

/// Tambah satu layanan ke pesanan yang belum diproses.
pub async fn add_extra(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
    Valid(input): Valid<ExtraLine>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }
    if order.status != OrderStatus::Received {
        invalid!(extras => "Layanan hanya bisa ditambah sebelum cucian diproses.");
    }
    if order_lines::extras(&order.id).await?.len() >= MAX_EXTRAS {
        invalid!(extras => format!("Maksimal {MAX_EXTRAS} layanan tambahan per pesanan."));
    }

    let (service, amount) =
        order_lines::checked(&user.branch_id, &input.service_id, &input.quantity).await?;
    let total = order.amount + amount;
    db::transaction(async |_| {
        order_lines::add(
            &user.branch_id,
            &order.id,
            &service,
            input.quantity.clone(),
            amount,
        )
        .await?;
        update!(order { amount: total }).await?;
        Ok(())
    })
    .await?;

    audit::record(
        &user.branch_id,
        &user.id,
        "order.updated",
        "order",
        &order.id,
        json!({ "added": service.name, "quantity": input.quantity, "amount": total }),
    )
    .await?;

    inertia::flash("toast", format!("{} ditambahkan.", service.name))?;

    Ok(redirect!(show, order))
}

pub async fn remove_extra(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
    extra: OrderExtra,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id || extra.order_id != order.id {
        laravel::abort!(404);
    }
    if order.status != OrderStatus::Received {
        inertia::flash(
            "error",
            "Layanan hanya bisa dihapus sebelum cucian diproses.",
        )?;
        return Ok(redirect!(show, order));
    }
    let total = order.amount - extra.amount;
    if total < order.paid_amount {
        inertia::flash(
            "error",
            "Total baru akan lebih kecil dari uang yang sudah dibayar.",
        )?;
        return Ok(redirect!(show, order));
    }

    db::transaction(async |_| {
        OrderExtra::query()
            .filter(OrderExtra::id.eq(extra.id))
            .delete()
            .await?;
        update!(order { amount: total }).await?;
        Ok(())
    })
    .await?;

    audit::record(
        &user.branch_id,
        &user.id,
        "order.updated",
        "order",
        &order.id,
        json!({ "removed": extra.service_name_snapshot, "amount": total }),
    )
    .await?;

    inertia::flash(
        "toast",
        format!("{} dihapus dari pesanan.", extra.service_name_snapshot),
    )?;

    Ok(redirect!(show, order))
}

/// Cucian yang sudah siap tetapi belum diambil, dari yang paling lama menunggu.
pub async fn pickup(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let clock = Clock::of(&user.branch_id).await?;
    let today = clock.today();
    let orders = Order::query()
        .filter(Order::branch_id.eq(user.branch_id.clone()))
        .filter(Order::status.eq(OrderStatus::Ready))
        .limit(300)
        .get()
        .await?;
    let names = customers_of(&orders).await?;
    let extras = order_lines::extras_of(&orders).await?;
    let ids: Vec<String> = orders.iter().map(|order| order.id.clone()).collect();
    let ready = OrderStatusHistory::query()
        .filter(OrderStatusHistory::order_id.is_in(ids.clone()))
        .filter(OrderStatusHistory::next_status.eq(OrderStatus::Ready))
        .get()
        .await?;
    let messages = OrderNotification::query()
        .filter(OrderNotification::order_id.is_in(ids))
        .filter(OrderNotification::kind.eq(NotificationKind::ReadyForPickup))
        .get()
        .await?;

    let mut rows: Vec<(i64, Value)> = orders
        .iter()
        .map(|order| {
            let days = ready
                .iter()
                .filter(|step| step.order_id == order.id)
                .map(|step| clock.date(step.changed_at))
                .max()
                .map_or(0, |since| i64::from((today - since).get_days()));
            let reminded_at = messages
                .iter()
                .filter(|message| message.order_id == order.id)
                .map(|message| message.created_at)
                .max();
            (
                days,
                json!({ "order": order, "days": days, "reminded_at": reminded_at }),
            )
        })
        .collect();
    rows.sort_by_key(|(days, _)| std::cmp::Reverse(*days));
    let rows: Vec<Value> = rows.into_iter().map(|(_, row)| row).collect();
    let branch_name = Branch::query()
        .filter(Branch::id.eq(user.branch_id))
        .first_or_fail()
        .await?
        .name;

    Ok(inertia::render(
        "Orders/Pickup",
        props! { rows, names, extras, branch_name, remind_after => PICKUP_REMINDER_DAYS },
    ))
}

pub async fn advance(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    let Some(next) = order.status.next() else {
        inertia::flash("error", "Status pesanan ini tidak bisa dilanjutkan.")?;
        return Ok(redirect!(show, order));
    };

    if !can_transition(order.status, next) {
        inertia::flash("error", "Transisi status tidak diizinkan.")?;
        return Ok(redirect!(show, order));
    }

    let lines = order_lines::lines(&order).await?;
    if !crate::actions::inventory::can_consume(&user.branch_id, &lines, next).await? {
        inertia::flash(
            "error",
            "Stok bahan tidak cukup untuk tahap ini. Status tidak diubah.",
        )?;
        return Ok(redirect!(show, order));
    }

    let previous = order.status;
    update!(order { status: next }).await?;

    crate::actions::inventory::consume_for_status(&user.branch_id, &user.id, &order, &lines, next)
        .await?;

    create!(OrderStatusHistory {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        order_id: order.id.clone(),
        previous_status: Some(previous),
        next_status: next,
        actor_id: user.id.clone(),
    })
    .await?;

    crate::actions::audit::record(
        &user.branch_id,
        &user.id,
        "order.status_changed",
        "order",
        &order.id,
        serde_json::json!({ "from": previous, "to": next }),
    )
    .await?;

    inertia::flash("toast", format!("Status pesanan menjadi {}.", next.label()))?;

    Ok(Redirect::back())
}

pub async fn record_payment(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
    Valid(input): Valid<RecordPayment>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    if input.amount <= 0 {
        invalid!(amount => "Nominal pembayaran harus lebih dari 0.");
    }

    if order.status == OrderStatus::Cancelled {
        invalid!(amount => "Pesanan yang dibatalkan tidak dapat menerima pembayaran.");
    }

    let remaining = order.amount - order.paid_amount;
    if input.amount > remaining {
        invalid!(amount => "Pembayaran melebihi sisa tagihan.");
    }

    create!(Payment {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        order_id: order.id.clone(),
        amount: input.amount,
        method: input.method,
        actor_id: user.id.clone(),
    })
    .await?;

    let paid_amount = order.paid_amount + input.amount;
    update!(order { paid_amount }).await?;

    inertia::flash("toast", "Pembayaran tercatat.")?;

    Ok(redirect!(show, order))
}

pub async fn cancel(
    Authenticated(user): Authenticated<User>,
    mut order: Order,
    Valid(input): Valid<CancelOrder>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    if !user.is_owner() {
        laravel::abort!(403, "Hanya pemilik yang dapat membatalkan pesanan.");
    }

    if order.status.is_terminal() {
        inertia::flash(
            "error",
            "Pesanan yang sudah selesai atau dibatalkan tidak bisa dibatalkan.",
        )?;
        return Ok(redirect!(show, order));
    }

    let previous = order.status;
    update!(order {
        status: OrderStatus::Cancelled
    })
    .await?;

    create!(OrderStatusHistory {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        order_id: order.id.clone(),
        previous_status: Some(previous),
        next_status: OrderStatus::Cancelled,
        actor_id: user.id.clone(),
    })
    .await?;

    audit::record(
        &user.branch_id,
        &user.id,
        "order.cancelled",
        "order",
        &order.id,
        json!({ "from": previous, "reason": input.reason }),
    )
    .await?;

    inertia::flash("toast", "Pesanan dibatalkan.")?;

    Ok(redirect!(show, order))
}

pub async fn refund(
    Authenticated(user): Authenticated<User>,
    order: Order,
    Valid(input): Valid<RefundOrder>,
) -> laravel::Result<Redirect> {
    if order.branch_id != user.branch_id {
        laravel::abort!(404);
    }

    if order.status != OrderStatus::Cancelled {
        invalid!(amount => "Refund hanya untuk pesanan yang sudah dibatalkan.");
    }

    if input.amount <= 0 || input.amount > order.paid_amount - refunded(&order.id).await? {
        invalid!(amount => "Refund melebihi saldo pembayaran bersih.");
    }

    create!(OrderRefund {
        id: laravel::str::uuid(),
        branch_id: user.branch_id.clone(),
        order_id: order.id.clone(),
        amount: input.amount,
        reason: input.reason,
        method: input.method,
        actor_id: user.id.clone(),
    })
    .await?;

    audit::record(
        &user.branch_id,
        &user.id,
        "order.refunded",
        "order",
        &order.id,
        json!({ "amount": input.amount, "method": input.method }),
    )
    .await?;

    inertia::flash("toast", "Refund tercatat.")?;

    Ok(redirect!(show, order))
}

/// Pencarian global: maksimal lima pesanan dan lima pelanggan per cabang.
pub async fn search(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<OrderFilters>,
) -> laravel::Result<Json<serde_json::Value>> {
    let term = filters.search.unwrap_or_default();
    if term.trim().chars().count() < 2 {
        return Ok(Json(serde_json::json!({ "orders": [], "customers": [] })));
    }

    let owners = matching_customers(&user.branch_id, term.trim()).await?;
    let orders = Order::query()
        .filter(Order::branch_id.eq(user.branch_id.clone()))
        .filter(db::any([
            Order::id.contains(term.trim()),
            Order::customer_id.is_in(owners),
        ]))
        .order_by(Order::received_at.desc())
        .limit(5)
        .get()
        .await?;

    // Operator tidak membuka halaman pelanggan.
    let customers = match user.role {
        UserRole::Operator => Vec::new(),
        _ => {
            Customer::query()
                .filter(Customer::branch_id.eq(user.branch_id))
                .filter(db::any([
                    Customer::name.contains(term.trim()),
                    Customer::phone.contains(term.trim()),
                ]))
                .limit(5)
                .get()
                .await?
        }
    };

    Ok(Json(
        serde_json::json!({ "orders": orders, "customers": customers }),
    ))
}

use std::collections::BTreeMap;

use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::ToSpan;
use laravel::time::civil::Date;
use laravel::validation::invalid;
use serde::Serialize;

use crate::actions::branches;
use crate::actions::csv::csv_cell;
use crate::actions::time::Clock;
use crate::models::{
    Customer, Expense, Order, OrderExtra, OrderRefund, OrderStatus, Payment, PaymentMethod, User,
};

const METHODS: [PaymentMethod; 4] = [
    PaymentMethod::Cash,
    PaymentMethod::Transfer,
    PaymentMethod::Qris,
    PaymentMethod::Other,
];

#[laravel::query]
#[derive(serde::Serialize)]
pub struct ReportFilters {
    pub from: Option<String>,
    pub to: Option<String>,
}

#[derive(Serialize)]
struct MethodRow {
    method: &'static str,
    total: i64,
}

#[derive(Serialize)]
struct RankRow {
    name: String,
    orders: i64,
    total: i64,
}

#[derive(Serialize)]
struct Report {
    from: String,
    to: String,
    order_count: i64,
    gross: i64,
    received: i64,
    refunded: i64,
    expense_total: i64,
    net: i64,
    previous_received: i64,
    by_method: Vec<MethodRow>,
    /// Penerimaan per hari, atau per bulan bila rentangnya panjang.
    chart: Vec<(String, i64)>,
    services: Vec<RankRow>,
    customers: Vec<RankRow>,
}

/// Rentang yang diminta; tanpa pilihan, 30 hari terakhir.
fn range(filters: &ReportFilters, today: Date) -> laravel::Result<(Date, Date)> {
    let date = |value: &Option<String>| value.as_deref().and_then(|text| text.parse::<Date>().ok());
    let to = date(&filters.to).unwrap_or(today);
    let from = date(&filters.from).unwrap_or_else(|| to - 29.days());

    if from > to {
        invalid!(from => "Tanggal mulai harus sebelum tanggal akhir.");
    }
    if from + 366.days() < to {
        invalid!(to => "Rentang laporan maksimal 366 hari.");
    }

    Ok((from, to))
}

fn length(from: Date, to: Date) -> i64 {
    let mut days = 1;
    let mut day = from;
    while day < to {
        day += 1.days();
        days += 1;
    }
    days
}

fn ranked(rows: BTreeMap<String, (i64, i64)>) -> Vec<RankRow> {
    let mut rows: Vec<RankRow> = rows
        .into_iter()
        .map(|(name, (orders, total))| RankRow {
            name,
            orders,
            total,
        })
        .collect();
    rows.sort_by_key(|row| std::cmp::Reverse(row.total));
    rows.truncate(8);
    rows
}

async fn build(branch_id: &str, clock: &Clock, from: Date, to: Date) -> laravel::Result<Report> {
    let in_range = |date: Date| date >= from && date <= to;
    let days = length(from, to);
    let previous_from = from - days.days();

    let orders: Vec<Order> = Order::query()
        .filter(Order::branch_id.eq(branch_id.to_owned()))
        .get()
        .await?
        .into_iter()
        .filter(|order| in_range(clock.date(order.received_at)))
        .collect();
    let payments = Payment::query()
        .filter(Payment::branch_id.eq(branch_id.to_owned()))
        .get()
        .await?;
    let refunds = OrderRefund::query()
        .filter(OrderRefund::branch_id.eq(branch_id.to_owned()))
        .get()
        .await?;
    let expense_total: i64 = Expense::query()
        .filter(Expense::branch_id.eq(branch_id.to_owned()))
        .filter(Expense::incurred_at.between(from, to))
        .get()
        .await?
        .iter()
        .map(|expense| expense.amount)
        .sum();

    let mut buckets: BTreeMap<String, i64> = BTreeMap::new();
    let bucket = |date: Date| match days > 62 {
        true => format!("{:04}-{:02}", date.year(), date.month()),
        false => date.to_string(),
    };
    let mut day = from;
    while day <= to {
        buckets.insert(bucket(day), 0);
        day += 1.days();
    }

    let mut by_method: Vec<MethodRow> = METHODS
        .iter()
        .map(|method| MethodRow {
            method: method.label(),
            total: 0,
        })
        .collect();
    let (mut received, mut previous_received) = (0, 0);
    for payment in &payments {
        let date = clock.date(payment.received_at);
        if in_range(date) {
            received += payment.amount;
            *buckets.entry(bucket(date)).or_default() += payment.amount;
            if let Some(row) = by_method
                .iter_mut()
                .find(|row| row.method == payment.method.label())
            {
                row.total += payment.amount;
            }
        } else if date >= previous_from && date < from {
            previous_received += payment.amount;
        }
    }
    let refunded: i64 = refunds
        .iter()
        .filter(|refund| in_range(clock.date(refund.created_at)))
        .map(|refund| refund.amount)
        .sum();

    let billed: Vec<&Order> = orders
        .iter()
        .filter(|order| order.status != OrderStatus::Cancelled)
        .collect();
    let names: BTreeMap<String, String> = Customer::query()
        .filter(Customer::branch_id.eq(branch_id.to_owned()))
        .get()
        .await?
        .into_iter()
        .map(|customer| (customer.id.to_string(), customer.name))
        .collect();
    let mut extras: BTreeMap<String, Vec<OrderExtra>> = BTreeMap::new();
    for extra in OrderExtra::query()
        .filter(OrderExtra::branch_id.eq(branch_id.to_owned()))
        .get()
        .await?
    {
        extras
            .entry(extra.order_id.clone())
            .or_default()
            .push(extra);
    }
    let (mut services, mut customers) = (BTreeMap::new(), BTreeMap::new());
    for order in &billed {
        let service: &mut (i64, i64) = services
            .entry(order.service_name_snapshot.clone())
            .or_default();
        // Biaya dan diskon pesanan ikut layanan pertama.
        let extras = extras.get(&order.id).map(Vec::as_slice).unwrap_or_default();
        service.0 += 1;
        service.1 += order.amount - extras.iter().map(|extra| extra.amount).sum::<i64>();
        for extra in extras {
            let service: &mut (i64, i64) = services
                .entry(extra.service_name_snapshot.clone())
                .or_default();
            service.0 += 1;
            service.1 += extra.amount;
        }
        let name = names
            .get(&order.customer_id.to_string())
            .cloned()
            .unwrap_or_default();
        let customer: &mut (i64, i64) = customers.entry(name).or_default();
        customer.0 += 1;
        customer.1 += order.amount;
    }

    Ok(Report {
        from: from.to_string(),
        to: to.to_string(),
        order_count: orders.len() as i64,
        gross: billed.iter().map(|order| order.amount).sum(),
        received,
        refunded,
        expense_total,
        net: received - refunded - expense_total,
        previous_received,
        by_method,
        chart: buckets.into_iter().collect(),
        services: ranked(services),
        customers: ranked(customers),
    })
}

pub async fn index(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<ReportFilters>,
) -> laravel::Result<Page> {
    let clock = Clock::of(&user.branch_id).await?;
    let (from, to) = range(&filters, clock.today())?;
    let report = build(&user.branch_id, &clock, from, to).await?;

    // Rekap lintas cabang, hanya bila akun ini punya lebih dari satu.
    let branches = branches::accessible(&user).await?;
    let mut branch_rows = Vec::new();
    if branches.len() > 1 {
        for branch in branches {
            let clock = Clock::of(&branch.id).await?;
            let income: i64 = Payment::query()
                .filter(Payment::branch_id.eq(branch.id.clone()))
                .get()
                .await?
                .iter()
                .filter(|payment| (from..=to).contains(&clock.date(payment.received_at)))
                .map(|payment| payment.amount)
                .sum();
            branch_rows.push(
                serde_json::json!({ "id": branch.id, "name": branch.name, "income": income }),
            );
        }
    }

    Ok(inertia::render(
        "Reports/Index",
        props! { report, branch_rows },
    ))
}

/// Ekspor laporan untuk rentang tanggal sebagai CSV.
pub async fn export(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<ReportFilters>,
) -> laravel::Result<Response> {
    let clock = Clock::of(&user.branch_id).await?;
    let (from, to) = range(&filters, clock.today())?;
    let report = build(&user.branch_id, &clock, from, to).await?;

    let mut out = format!(
        "metrik,nilai\nperiode,{from} s/d {to}\njumlah_pesanan,{}\ntotal_tagihan,{}\npenerimaan,{}\nrefund,{}\npengeluaran,{}\nbersih,{}\n",
        report.order_count,
        report.gross,
        report.received,
        report.refunded,
        report.expense_total,
        report.net,
    );

    out.push_str("\nmetode,total\n");
    for row in &report.by_method {
        out.push_str(&format!("{},{}\n", csv_cell(row.method, false), row.total));
    }
    for (title, rows) in [
        ("layanan", &report.services),
        ("pelanggan", &report.customers),
    ] {
        out.push_str(&format!("\n{title},pesanan,total\n"));
        for row in rows {
            out.push_str(&format!(
                "{},{},{}\n",
                csv_cell(&row.name, false),
                row.orders,
                row.total
            ));
        }
    }
    out.push_str("\ntanggal,penerimaan\n");
    for (date, total) in &report.chart {
        out.push_str(&format!("{date},{total}\n"));
    }

    Ok(Response::new(out)
        .with_header("Content-Type", "text/csv; charset=utf-8")
        .with_header(
            "Content-Disposition",
            "attachment; filename=\"laporan.csv\"",
        ))
}

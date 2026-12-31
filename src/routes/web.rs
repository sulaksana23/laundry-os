use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{
    audit, backup, customer_import, customers, dashboard, diag, finance, inventory, lacak, license, notifications,
    order_import, orders, recipes, reconciliation, reports, services, sessions, settings, transfers,
};
use crate::http::middleware::{ensure_active, front_desk, owner_only};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route.get("/register", sessions::register_create);
        route.post("/register", sessions::register_store);
    });

    route.get("/diag", diag::show);

    route.get("/lacak", lacak::show);
    route.post("/lacak", lacak::track);

    route.middleware((Authenticate, ensure_active)).group(|route| {
        route.post("/logout", sessions::destroy);

        route.get("/", dashboard::show);

        // Pencarian global (JSON): maksimal 5 pesanan dan 5 pelanggan per cabang.
        route.get("/api/search", orders::search);

        // Semua staf, termasuk operator.
        route.get("/orders", orders::index);
        route.get("/orders/board", orders::board);
        route.get("/orders/{order}", orders::show);
        route.get("/orders/{order}/print", orders::print);
        route.post("/orders/{order}/status", orders::advance);
        route.get("/services", services::index);
        route.get("/inventory", inventory::index);
        route.post("/inventory/{inventory_item}/movements", inventory::record_movement);
        route.get("/settings", settings::index);
        route.post("/settings/branch", settings::switch_branch);
        route.post("/settings/password", settings::update_password);

        route.middleware(front_desk).group(|route| {
            route.get("/orders/new", orders::create);
            route.post("/orders", orders::store);
            route.post("/orders/{order}", orders::update);
            route.post("/orders/{order}/payments", orders::record_payment);
            route.get("/customers", customers::index);
            route.post("/customers", customers::store);
            route.get("/customers/{customer}", customers::show);
            route.post("/customers/{customer}", customers::update);
            route.get("/finance", finance::index);
            route.post("/finance/expenses", finance::store_expense);
            route.post("/finance/cash-closing", finance::close_cash);
            route.get("/orders/{order}/notifications", notifications::index);
            route.post("/orders/{order}/notifications", notifications::store);
            route.post(
                "/orders/{order}/notifications/{order_notification}",
                notifications::update,
            );
            route.get("/transfers", transfers::index);
            route.post("/orders/{order}/transfer", transfers::store);
            route.get("/orders/pickup", orders::pickup);
            route.post("/orders/{order}/extras", orders::add_extra);
            route.post("/orders/{order}/extras/{order_extra}/delete", orders::remove_extra);
        });

        route.middleware(owner_only).group(|route| {
            route.get("/orders/import", order_import::index);
            route.post("/orders/import", order_import::store);
            route.get("/orders/export", order_import::export);
            route.get("/customers/import", customer_import::index);
            route.post("/customers/import", customer_import::store);
            route.get("/customers/export", customer_import::export);
            route.post("/orders/{order}/cancel", orders::cancel);
            route.post("/orders/{order}/refunds", orders::refund);
            route.post("/services", services::store);
            route.post("/services/{service}", services::update);
            route.post("/inventory", inventory::store);
            route.post("/inventory/{inventory_item}", inventory::update);
            route.get("/finance/reconciliation", reconciliation::index);
            route.post("/finance/reconciliation", reconciliation::store);
            route.post(
                "/finance/reconciliation/{reconciliation_row}/match",
                reconciliation::match_row,
            );
            route.post(
                "/finance/reconciliation/{reconciliation_row}/ignore",
                reconciliation::ignore_row,
            );
            route.post("/finance/expenses/{expense}/delete", finance::delete_expense);
            route.get("/reports", reports::index);
            route.get("/reports/export", reports::export);
            route.get("/recipes", recipes::index);
            route.post("/recipes", recipes::store);
            route.post("/recipes/{service_inventory_recipe}/delete", recipes::delete);
            route.get("/audit", audit::index);
            route.get("/license", license::index);
            route.post("/license", license::store);
            route.get("/settings/backup", backup::index);
            route.get("/settings/backup/export", backup::export);
            route.post("/settings/backup/restore", backup::restore);
            route.post("/settings/profile", settings::update_profile);
            route.post("/settings/staff", settings::store_staff);
            route.post("/settings/staff/{user}", settings::update_staff);
            route.post("/settings/staff/{user}/password", settings::reset_staff_password);
            route.post("/settings/branches", settings::store_branch);
        });
    });
}

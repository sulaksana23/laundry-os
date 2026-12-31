use laravel::prelude::*;
use qrcode::QrCode;
use qrcode::render::svg;

fn is_local(host: &str) -> bool {
    let name = host.split(':').next().unwrap_or_default();
    name == "localhost" || name.starts_with("127.") || name.is_empty()
}

/// Alamat yang bisa dibuka pelanggan dari ponselnya, atau `None` bila aplikasi hanya jalan lokal.
fn public_base(request: &Request) -> Option<String> {
    let host = request.header("host").unwrap_or_default();
    if !is_local(host) {
        let scheme = request.header("x-forwarded-proto").unwrap_or("https");
        return Some(format!("{scheme}://{host}"));
    }
    let app_url = std::env::var("APP_URL").ok()?;
    let host = app_url.split("://").nth(1)?;
    (!is_local(host)).then(|| app_url.trim_end_matches('/').to_owned())
}

/// Kode QR (SVG) menuju halaman lacak pesanan ini.
pub fn for_order(request: &Request, order_id: &str) -> Option<String> {
    let url = format!("{}/lacak?nomor={order_id}", public_base(request)?);
    let code = QrCode::new(url).ok()?;
    Some(code.render::<svg::Color>().min_dimensions(160, 160).build())
}

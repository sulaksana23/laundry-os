use laravel::time::civil::Date;

/// Tanpa 0/O dan 1/I/L, supaya mudah dibacakan lewat telepon.
const ALPHABET: &str = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/// Nomor pesanan yang pendek, tetapi bagian acaknya tidak bisa ditebak dari pesanan lain
/// karena nomor ini juga dipakai untuk melacak pesanan tanpa login.
pub fn new(today: Date) -> String {
    let code: String = laravel::str::random(200)
        .to_uppercase()
        .chars()
        .filter(|letter| ALPHABET.contains(*letter))
        .take(6)
        .collect();

    format!(
        "ORD-{:02}{:02}{:02}-{code}",
        today.year() % 100,
        today.month(),
        today.day()
    )
}

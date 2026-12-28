use laravel::time::Timestamp;
use laravel::time::civil::Date;

use crate::models::Branch;

/// Zona waktu cabang bila belum diatur.
pub const DEFAULT_TIMEZONE: &str = "Asia/Makassar";

/// Zona waktu yang bisa dipilih di Pengaturan.
pub const TIMEZONES: [(&str, &str); 3] = [
    ("Asia/Jakarta", "WIB"),
    ("Asia/Makassar", "WITA"),
    ("Asia/Jayapura", "WIT"),
];

/// Tanggal dan jam menurut zona waktu satu cabang.
pub struct Clock {
    timezone: String,
}

impl Clock {
    pub async fn of(branch_id: &str) -> laravel::Result<Self> {
        let timezone = Branch::query()
            .filter(Branch::id.eq(branch_id.to_owned()))
            .first()
            .await?
            .map(|branch| branch.timezone)
            .filter(|timezone| laravel::now().in_tz(timezone).is_ok())
            .unwrap_or_else(|| DEFAULT_TIMEZONE.to_owned());

        Ok(Self { timezone })
    }

    pub fn timezone(&self) -> &str {
        &self.timezone
    }

    pub fn today(&self) -> Date {
        self.date(laravel::now().timestamp())
    }

    pub fn date(&self, timestamp: Timestamp) -> Date {
        timestamp
            .in_tz(&self.timezone)
            .map(|zoned| zoned.date())
            .unwrap_or_else(|_| laravel::now().date())
    }
}

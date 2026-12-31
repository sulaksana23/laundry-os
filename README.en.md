# LaundryOS

[Bahasa Indonesia](README.md)

A laundry management app: orders, customers, supplies, finance and reports in one place. Built with Laravel for Rust, React and PostgreSQL. The interface is in Indonesian.

![LaundryOS overview page](docs/images/ringkasan.png)

All screenshots use sample data.

## Features

- **Orders:** by weight, piece or pair, with several services per order, express and delivery fees, discounts, down payments and 80 mm receipts
- **Production board:** active orders by stage, with late orders marked
- **Waiting for pickup:** finished laundry that hasn't been collected, longest wait first
- **Customer tracking:** customers check their order at `/lacak` without logging in, from a link or the QR code on the receipt
- **Supplies:** stock movements, low-stock warnings, and materials deducted automatically at each stage
- **Finance:** expenses, daily cash closing, and matching transfers against a bank statement CSV
- **Reports:** income over time, best-selling services, top customers and branch comparison
- **Branches and roles:** separate data for each branch, with owner, cashier and operator access
- **Backup:** export and restore a branch as JSON

![Production board by stage](docs/images/papan-produksi.png)

## Quick start

You need stable Rust, Node.js 22 or newer, and Docker.

```bash
git clone https://github.com/sulaksana23/laundry-os.git
cd laundry-os
docker compose up -d
cp .env.example .env   # set APP_KEY to the output of: openssl rand -base64 32
cargo run -- migrate --force
npm install
npm run build
cargo run -- serve --port 8002
```

Open <http://localhost:8002> and create an owner account at `/register`.

## Tests

```bash
cargo test --test domain     # business rules
cargo test --test features   # HTTP flows, needs PostgreSQL running
```

## Current limits

- WhatsApp opens with the message filled in, but staff press send.
- Transfers and QRIS payments are recorded by hand. There is no payment gateway.

## License

[MIT](LICENSE)

# Stockroom – Inventory & Order System

[![Tests](https://github.com/Andrey06123/Inventory-Managment/actions/workflows/tests.yml/badge.svg)](https://github.com/Andrey06123/Inventory-Managment/actions/workflows/tests.yml)

A small inventory and order management app. ASP.NET Core Web API with PostgreSQL on the back end and a plain HTML/CSS/JS front end served from `wwwroot`.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Products** – create, edit, delete, search by name or SKU, filter by category and low stock
- **Customers** – create and list
- **Orders** – one customer, several product lines, live total while you build the order
- **Order statuses** – Pending → Paid → Shipped, or Cancelled (stock goes back)
- **Dashboard** – total products, low-stock items, orders today, revenue this month
- Dark UI that works on desktop and phone

## Tech stack

- .NET 10, ASP.NET Core Web API (controllers)
- PostgreSQL 17 + Entity Framework Core 10 (Npgsql) with migrations
- Vanilla JavaScript (ES modules), no frameworks, no build step
- xUnit + SQLite in-memory for tests
- Docker Compose
- Swagger UI at `/swagger`

## Getting started

### With Docker (easiest)

```bash
docker compose up --build
```

Open http://localhost:8080. The database is migrated and seeded on startup (16 products, 5 customers, 6 orders).

API docs: http://localhost:8080/swagger

To start again with a clean database:

```bash
docker compose down -v
```

### Without Docker for the API

You need the .NET 10 SDK and a PostgreSQL instance. The easiest way is to only start the database container:

```bash
docker compose up -d db
dotnet run --project src/Inventory.Api
```

The app runs on http://localhost:5080. The connection string is in `src/Inventory.Api/appsettings.json`.

### Tests

```bash
dotnet test
```

Tests use SQLite in-memory, so no database or Docker is needed.

### Migrations

```bash
dotnet tool restore
dotnet ef migrations add <Name> -p src/Inventory.Api -o Data/Migrations
```

## Project structure

```
src/Inventory.Api
├── Controllers/   thin controllers, only call services
├── Services/      OrderService (all order rules), ProductService, CustomerService, DashboardService
├── Dtos/          request / response types and validation
├── Models/        EF Core entities
├── Data/          DbContext, migrations, seed data
├── Errors/        exception types and the JSON error shape
├── Middleware/    global error handler
└── wwwroot/       front end (index.html, css, js/views)
tests/Inventory.Tests
```

## Business rules

| Rule | Where |
|------|-------|
| An order fails if any product does not have enough stock, and the error names the product | `OrderService.CreateAsync` |
| Stock is reduced in the same transaction that saves the order | `OrderService.SaveInTransactionAsync` |
| Cancelling an order puts the stock back | `OrderService.UpdateStatusAsync` |
| A shipped order cannot be cancelled | `OrderService.UpdateStatusAsync` |
| Price and name are copied into the order line, so later price changes do not affect old orders | `OrderLine.UnitPrice`, `OrderLine.ProductName` |
| Two orders for the last item cannot both succeed | row version on `Product` (see below) |
| Stock can never be negative | check constraint `CK_Products_StockQuantity` |

Allowed status changes: `Pending → Paid → Shipped`, and `Pending/Paid → Cancelled`.

## Concurrency handling

The problem: two people order the last item at the same moment. Both requests read `stock = 1`, both pass the stock check, both save `stock = 0`, and you sold an item you don't have.

The fix is **optimistic concurrency** with a row version on `Product`:

- PostgreSQL has a hidden system column `xmin` on every row that changes on every update. EF Core (Npgsql) maps `Product.RowVersion` to it, so no extra column or trigger is needed.
- When EF saves a product it adds the version it read to the `WHERE` clause:

  ```sql
  UPDATE "Products" SET "StockQuantity" = 0
  WHERE "Id" = 15 AND xmin = 1234;
  ```

- The first request updates the row and `xmin` changes. The second request's `UPDATE` matches 0 rows, EF throws `DbUpdateConcurrencyException`, the transaction is rolled back (the order is not saved either) and the API returns:

  ```json
  HTTP 409
  {
    "status": 409,
    "code": "concurrency_conflict",
    "message": "Stock for 'Cat6 Ethernet Cable 5m' was changed by another order at the same time. Please refresh and try again."
  }
  ```

If the second request comes in after the first one has already committed, it simply sees the new stock and gets the normal `insufficient_stock` error. Either way only one order succeeds. Cancelling uses the same protection, so two cancels at the same time can't put the stock back twice.

Why optimistic and not a lock: conflicts are rare, so there is no reason to lock rows for every order. When a conflict does happen, the user gets a clear message and can try again.

You can try it yourself: the seed data has only 1 *Cat6 Ethernet Cable 5m* left. Hold a lock on that row in `psql` while placing an order in the UI:

```sql
BEGIN;
UPDATE "Products" SET "StockQuantity" = 0 WHERE "Sku" = 'NE-4002';
-- place the order in the browser now, then:
COMMIT;
```

## API

| Method | Endpoint | Notes |
|--------|----------|-------|
| GET | `/api/products?search=&category=&lowStock=true` | list and filter |
| GET | `/api/products/categories` | distinct categories |
| GET / PUT / DELETE | `/api/products/{id}` | delete is blocked if the product is used in orders |
| POST | `/api/products` | |
| GET / POST | `/api/customers` | |
| GET | `/api/orders?status=Paid` | |
| GET | `/api/orders/{id}` | |
| POST | `/api/orders` | `{ "customerId": 1, "lines": [{ "productId": 2, "quantity": 3 }] }` |
| PATCH | `/api/orders/{id}/status` | `{ "status": "Cancelled" }` |
| GET | `/api/dashboard` | |

All errors have the same shape:

```json
{ "status": 400, "code": "validation_failed", "message": "One or more fields are invalid.", "errors": { "price": ["Price must be greater than zero."] } }
```

## Screenshots

| New order | Orders |
|-----------|--------|
| ![New order](docs/screenshots/new-order.png) | ![Orders](docs/screenshots/orders.png) |

| Products | Mobile |
|----------|--------|
| ![Products](docs/screenshots/products.png) | <img src="docs/screenshots/mobile.png" width="260"> |

## Notes

- "Orders today" and "revenue this month" are calculated in UTC.
- Revenue only counts Paid and Shipped orders.
- No authentication, on purpose, to keep the scope small.

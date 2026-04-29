# IICT Inventory Management System

A full-stack inventory management system built with **Node.js (Express)**, **PostgreSQL**, and **Next.js**, designed for the Indian Institute of Chemical Technology (IICT).

## Features

- **Role-Based Access Control** — Admin, Inventory Manager, and Staff roles with granular permissions
- **Transaction-Safe Stock Mutations** — Database triggers enforce stock integrity; row-level locking prevents race conditions
- **Audit Logging** — Synchronous, transaction-safe audit trail for all critical operations
- **Rate Limiting** — Global and auth-specific rate limiting with Helmet security headers
- **Real-Time Low Stock Alerts** — Database views and triggers for automated stock monitoring
- **Tender Notices** — RFQ management for procurement workflows
- **Notifications** — In-app notification system with read/unread tracking
- **Dockerized** — Full Docker Compose setup for development and production

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Node.js 20, Express 4, TypeScript 5 |
| **Database** | PostgreSQL 16 |
| **Auth** | JWT (access + refresh tokens), bcrypt |
| **Validation** | Zod |
| **Frontend** | Next.js 14 (App Router), React 18, TailwindCSS 4, lucide-react |
| **Containerization** | Docker, Docker Compose |

---

## Project Structure

```
IICT_inventory_management/
├── backend/                          # Express API server
│   ├── src/
│   │   ├── config/                   # App and database configuration
│   │   ├── database/
│   │   │   ├── migrations/           # 13 SQL migrations (schema, triggers, views, seeds)
│   │   │   ├── queries/              # Complex raw SQL queries
│   │   │   ├── seeds/                # Seed data scripts
│   │   │   ├── migrationRunner.ts    # Migration engine
│   │   │   ├── migrate.ts            # Migration entry point
│   │   │   └── rollback.ts           # Rollback entry point
│   │   ├── middleware/               # Auth, authorization, validation, rate limiting
│   │   ├── modules/                  # Feature modules (clean architecture)
│   │   │   ├── auth/                 # Login, register, refresh, profile
│   │   │   ├── users/                # User CRUD and deactivation
│   │   │   ├── categories/           # Item category management
│   │   │   ├── items/                # Item CRUD and low-stock queries
│   │   │   ├── receipts/             # Stock receipt entries
│   │   │   ├── requests/             # Item requests with approve/reject workflow
│   │   │   ├── issuances/            # Stock issuance records
│   │   │   ├── tenders/              # Tender/RFQ notices
│   │   │   ├── notifications/        # User notifications
│   │   │   └── audit/                # Audit log viewer (admin only)
│   │   ├── shared/
│   │   │   ├── constants/            # Roles and other constants
│   │   │   ├── errors/               # Custom error classes
│   │   │   └── services/             # Transaction manager, audit writer, notification dispatcher
│   │   ├── app.ts                    # Express app setup
│   │   └── server.ts                 # Server entry point
│   ├── Dockerfile                    # Production build
│   ├── Dockerfile.dev                # Development build (hot-reload)
│   └── .dockerignore
│
├── frontend/                         # Next.js web application
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/               # Login and Register pages
│   │   │   ├── (dashboard)/          # Protected dashboard layout
│   │   │   ├── layout.tsx            # Root layout
│   │   │   └── page.tsx              # Root redirect
│   │   ├── components/
│   │   │   ├── layout/               # Sidebar, Header
│   │   │   └── ui/                   # Reusable UI components (Button, Input, Alert, etc.)
│   │   ├── contexts/                 # React contexts (AuthContext)
│   │   ├── hooks/                    # Custom hooks (useAuth, useApi, useProtectedRoute)
│   │   └── lib/                      # API client, utilities
│   ├── Dockerfile
│   ├── Dockerfile.dev
│   └── .dockerignore
│
├── docker-compose.yml                # Production compose
├── docker-compose.dev.yml            # Development compose (hot-reload)
├── Makefile                          # Make commands
├── Taskfile.yaml                     # Taskfile commands
├── postman_collection.json           # 52-request Postman collection
├── .env.example                      # Environment template
└── .dockerignore

```

---

## Getting Started

### Prerequisites

- **Docker & Docker Compose** (recommended)
- **Node.js 20+** (for local development without Docker)
- **PostgreSQL 16** (for local development without Docker)

### Quick Start (Docker)

```bash
# 1. Clone the repository
git clone <repository-url>
cd IICT_inventory_management

# 2. Set up environment
cp .env.example .env

# 3. Start all services
docker compose -f docker-compose.dev.yml up -d

# 4. Run database migrations
docker compose -f docker-compose.dev.yml --profile migration run --rm migrate

# 5. Access the application
# Frontend: http://localhost:3001
# Backend API: http://localhost:3000
```

### Quick Start (Local)

```bash
# Backend
cd backend
cp .env.example .env    # Edit .env with your PostgreSQL credentials
npm install
npm run db:migrate
npm run dev

# Frontend
cd frontend
cp .env.local.example .env.local   # Or edit directly
npm install
npm run dev
```

### Default Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@iict.local` | `Admin@1234` |

---

## Docker Commands

### Using Make

```bash
make help              # Show all commands
make dev-up            # Start development environment
make dev-logs          # Follow all logs
make dev-build         # Rebuild dev containers
make prod-up           # Start production environment
make prod-down         # Stop and remove volumes
make db-migrate        # Run database migrations
make db-rollback       # Rollback last migration
make db-shell          # Open psql shell
make db-status         # Show migration status
make shell-backend     # Shell into backend container
make shell-frontend    # Shell into frontend container
make clean             # Remove containers and volumes
```

### Using Taskfile

```bash
task dev:up            # Start development environment
task dev:down          # Stop development environment
task dev:logs          # Follow all logs
task prod:up           # Start production environment
task db:migrate        # Run database migrations
task db:rollback       # Rollback last migration
task db:shell          # Open psql shell
task setup             # Initialize project (env + services + migrations)
task clean:all         # Remove everything including images
```

### Using Docker Compose Directly

```bash
# Development
docker compose -f docker-compose.dev.yml up -d
docker compose -f docker-compose.dev.yml logs -f
docker compose -f docker-compose.dev.yml down

# Production
docker compose up -d
docker compose logs -f
docker compose down -v

# Migrations
docker compose -f docker-compose.dev.yml --profile migration run --rm migrate
```

---

## API Reference

Base URL: `http://localhost:3000/api/v1`

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/auth/register` | Register new user | Public |
| POST | `/auth/login` | Login and get tokens | Public |
| POST | `/auth/refresh` | Refresh access token | Public |
| POST | `/auth/logout` | Logout (invalidate token) | Authenticated |
| GET | `/auth/me` | Get current user profile | Authenticated |
| PATCH | `/auth/me` | Update profile / password | Authenticated |

### Users (Admin Only)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/users` | List all users (paginated) |
| GET | `/users/:id` | Get user by ID |
| POST | `/users` | Create new user |
| PATCH | `/users/:id` | Update user |
| POST | `/users/:id/deactivate` | Deactivate user |

### Categories

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/categories` | List categories | Public |
| GET | `/categories/:id` | Get category by ID | Public |
| POST | `/categories` | Create category | Manager |
| PATCH | `/categories/:id` | Update category | Manager |
| DELETE | `/categories/:id` | Delete category | Admin |

### Items

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/items` | List items (paginated, filterable) | Public |
| GET | `/items/:id` | Get item by ID | Public |
| GET | `/items/low-stock` | Get low stock items | Manager |
| POST | `/items` | Create item | Manager |
| PATCH | `/items/:id` | Update item | Manager |
| DELETE | `/items/:id` | Delete item | Admin |

### Receipts

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/receipts` | List receipts | Authenticated |
| GET | `/receipts/:id` | Get receipt by ID | Authenticated |
| POST | `/receipts` | Create receipt (increases stock) | Manager |
| PATCH | `/receipts/:id` | Update receipt metadata | Manager |
| DELETE | `/receipts/:id` | Delete receipt | Admin |

### Requests

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/requests` | List requests (paginated, filterable) | Authenticated |
| GET | `/requests/:id` | Get request by ID | Authenticated |
| GET | `/requests/pending` | List pending requests | Manager |
| POST | `/requests` | Create item request | Authenticated |
| POST | `/requests/:id/approve` | Approve request | Manager |
| POST | `/requests/:id/reject` | Reject request | Manager |

### Issuances

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/issuances` | List issuances | Authenticated |
| GET | `/issuances/:id` | Get issuance by ID | Authenticated |
| POST | `/issuances` | Create issuance (decreases stock) | Manager |
| DELETE | `/issuances/:id` | Delete issuance | Admin |

### Tenders

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/tenders` | List tenders | Public |
| GET | `/tenders/:id` | Get tender by ID | Public |
| POST | `/tenders` | Create tender | Manager |
| PATCH | `/tenders/:id` | Update tender | Manager |
| DELETE | `/tenders/:id` | Delete tender | Admin |

### Notifications

| Method | Endpoint | Description |
|---|---|---|
| GET | `/notifications` | List notifications |
| GET | `/notifications/:id` | Get notification by ID |
| POST | `/notifications` | Create notification |
| PATCH | `/notifications/:id/read` | Mark as read |
| PATCH | `/notifications/read-all` | Mark all as read |
| PATCH | `/notifications/read-many` | Mark many as read |
| DELETE | `/notifications/:id` | Delete notification |

### Audit Logs (Admin Only)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/audit-logs` | List audit logs (filterable) |
| GET | `/audit-logs/:id` | Get audit log by ID |

---

## Response Format

### Success Response

```json
{
  "data": { ... },
  "meta": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "lastPage": 5
  }
}
```

### Error Response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [
      { "field": "email", "message": "Invalid email format" }
    ]
  }
}
```

---

## Role Permissions

| Permission | Admin | Inventory Manager | Staff |
|---|:---:|:---:|:---:|
| Manage users | ✅ | ❌ | ❌ |
| Create/edit categories | ✅ | ✅ | ❌ |
| Delete categories | ✅ | ❌ | ❌ |
| Create/edit items | ✅ | ✅ | ❌ |
| Delete items | ✅ | ❌ | ❌ |
| View low stock | ✅ | ✅ | ❌ |
| Create receipts | ✅ | ✅ | ❌ |
| Delete receipts | ✅ | ❌ | ❌ |
| Create requests | ✅ | ✅ | ✅ |
| Approve/reject requests | ✅ | ✅ | ❌ |
| Create issuances | ✅ | ✅ | ❌ |
| Delete issuances | ✅ | ❌ | ❌ |
| Create/edit tenders | ✅ | ✅ | ❌ |
| Delete tenders | ✅ | ❌ | ❌ |
| Manage own notifications | ✅ | ✅ | ✅ |
| View audit logs | ✅ | ❌ | ❌ |

---

## Database Schema

### Core Tables

- **`users`** — User accounts with roles and status
- **`item_categories`** — Categories for organizing items
- **`items`** — Inventory items with stock tracking
- **`item_receipts`** — Stock-in records (supplier, challan, quality)
- **`item_requests`** — Item request workflow (pending → approved/rejected → issued)
- **`item_issuances`** — Stock-out records
- **`tender_notices`** — RFQ and tender publications
- **`notifications`** — User notification inbox
- **`audit_logs`** — Immutable audit trail
- **`_migrations`** — Migration tracking table

### Triggers

| Trigger | Action | Effect |
|---|---|---|
| `trg_stock_on_receipt` | INSERT on `item_receipts` | Increases `items.current_stock` |
| `trg_stock_on_issuance` | INSERT on `item_issuances` | Decreases `items.current_stock` (raises error if insufficient) |

### Views

| View | Purpose |
|---|---|
| `v_low_stock_items` | Items where `current_stock <= low_stock_threshold` |
| `v_pending_requests` | Requests pending for more than 7 days |

---

## Stock Integrity

- `current_stock` is **never directly modified** by the application
- All stock changes go through **database triggers**
- The issuance trigger raises an exception if `current_stock` would go below zero
- Application services use **row-level locking** (`SELECT ... FOR UPDATE`) for concurrent access safety
- Receipt/issuance quantity fields are **immutable** after creation; stock corrections require new entries

---

## Testing

### Postman Collection

Import `postman_collection.json` into Postman. It includes 52 pre-configured requests with sample payloads and auto-token capture on login.

### Manual Testing Workflow

```bash
# 1. Login as admin
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@iict.local","password":"Admin@1234"}'

# 2. Create a category
curl -X POST http://localhost:3000/api/v1/categories \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"IT Equipment","description":"Computers and peripherals"}'

# 3. Create an item
curl -X POST http://localhost:3000/api/v1/items \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"category_id":1,"name":"Dell Monitor 24","unit":"pieces","low_stock_threshold":5}'

# 4. Receive stock
curl -X POST http://localhost:3000/api/v1/receipts \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"item_id":1,"quantity_received":50,"supplier_name":"ABC Corp","quality_status":"good"}'

# 5. Request item
curl -X POST http://localhost:3000/api/v1/requests \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"item_id":1,"quantity_requested":5,"purpose":"Lab setup","department":"CS"}'
```

---

## Environment Variables

### Root `.env`

| Variable | Description | Default |
|---|---|---|
| `POSTGRES_DB` | Database name | `iict_inventory` |
| `POSTGRES_USER` | Database user | `postgres` |
| `POSTGRES_PASSWORD` | Database password | *(required)* |
| `JWT_SECRET` | JWT signing secret | *(required)* |
| `CORS_ORIGIN` | Allowed CORS origin | `http://localhost:3001` |
| `NEXT_PUBLIC_API_URL` | Backend API URL | `http://localhost:3000/api/v1` |

### Backend `.env` (additional)

| Variable | Description | Default |
|---|---|---|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Server port | `3000` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` |
| `DB_POOL_MIN` | Min connection pool | `2` |
| `DB_POOL_MAX` | Max connection pool | `10` |
| `JWT_ACCESS_EXPIRES_IN` | Access token expiry | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiry | `7d` |
| `BCRYPT_ROUNDS` | Password hashing rounds | `12` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window | `900000` |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | `100` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Auth rate limit window | `300000` |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | Max auth requests per window | `10` |

---

## Useful Queries

```sql
-- Check migration status
SELECT name, executed_at FROM _migrations ORDER BY name;

-- Low stock items
SELECT * FROM v_low_stock_items;

-- Pending requests older than 7 days
SELECT * FROM v_pending_requests;

-- Audit log for a specific item
SELECT * FROM audit_logs WHERE entity_type = 'items' AND entity_id = 1 ORDER BY created_at DESC;

-- Current stock by category
SELECT c.name AS category, i.name AS item, i.current_stock, i.low_stock_threshold
FROM items i JOIN item_categories c ON i.category_id = c.id
ORDER BY i.current_stock ASC;
```

---

## Architecture Notes

### Backend Layer Structure

```
Module/
├── module.controller.ts    # HTTP layer: parse request, call service, return response
├── module.service.ts       # Business logic: orchestrate repository calls, transactions, audit
├── module.repository.ts    # Data access: raw SQL queries via pg.Pool
├── module.validator.ts     # Zod schemas for request validation
└── module.routes.ts        # Express router with middleware chain
```

### Shared Services

- **`TransactionManager`** — Manages database transactions with automatic rollback on failure
- **`AuditWriter`** — Writes audit log entries within the same transaction as the operation
- **`NotificationDispatcher`** — Creates notifications for relevant events (approvals, rejections, etc.)

### Security

- **Helmet** — Security headers (XSS, content-type sniffing, etc.)
- **CORS** — Configurable origin whitelist
- **Rate Limiting** — Global (100 req/15min) and auth-specific (10 req/5min)
- **JWT** — Short-lived access tokens (15m) + long-lived refresh tokens (7d)
- **bcrypt** — Password hashing with configurable rounds (default: 12)

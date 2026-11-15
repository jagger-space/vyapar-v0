# SpareOX POS

SpareOX POS is a LAN-hosted point-of-sale system built with React, Fastify, PostgreSQL, and Docker Compose. It includes billing, inventory, staff management, sales history, reporting, cryptographically signed bill QR verification, pgAdmin, and printable receipts without loading browser assets from a CDN.

## Prerequisites

- Docker Engine
- Docker Compose v2 (`docker compose`)

Node.js 20+ and npm are only required when running the frontend or backend directly outside Docker.

## Start the application

From the repository root:

```sh
cp .env.example .env
docker compose up --build
```

Review `.env` before starting and replace every `change_me` or `replace_with` value.

Open the services from a computer on the same LAN:

- Web application: `http://<host>:8080`
- API health check: `http://<host>:4000/health`
- pgAdmin: `http://<host>:5050`

Replace `<host>` with the server hostname or LAN IP address. For example: `http://192.168.1.20:8080`.

## Default credentials

The initial development accounts are:

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `Admin@123` |
| Associate | `associate` | `Assoc@123` |

If `FIRST_ADMIN_BOOTSTRAP_PASSWORD` is configured and the first administrator has not been claimed, open `http://<host>:8080/setup-admin` and complete the one-time setup before using the administrator account.

> **Security warning:** The default passwords are public and are only suitable for initial LAN setup. Before live use, replace `JWT_SECRET` and `BILL_SIGNING_SECRET` with different long random secrets and rotate every default account password. Also replace the database, bootstrap, and pgAdmin passwords in `.env`. Never expose ports 4000, 5050, 5432, or 8080 directly to the public internet.

Administrators can change their password under **Settings** and can create a second full-rights administrator under **Users**.

## Signed bill QR verification

Every bill receives an opaque `SPX1` code signed with HMAC-SHA-256 using `BILL_SIGNING_SECRET`. The QR contains no customer or transaction details. Only an authenticated administrator or associate can submit it to **Verify Bill**.

The first successful scan is recorded as the first verification. Later successful scans show a possible duplicate or reprint warning together with the previous verifier and time. A repeated scan is a warning, not absolute proof of fraud, because a legitimate reprint uses the same signed QR.

The verification screen supports live camera scanning, taking or uploading a QR photo, and manual input from a hardware scanner. Browsers can block live camera access on non-HTTPS LAN addresses; the photo option remains available in that case.

Keep `BILL_SIGNING_SECRET` stable after bills are issued. Changing it invalidates every previously printed QR signature. If it is omitted, the server falls back to `JWT_SECRET` for compatibility, but a separate secret is strongly recommended.

### Full system reset

The **Settings → Hard-reset Shop POS** action deletes all application records, including users, roles, bills, products, inventory transactions, and uploaded bill templates. It preserves the PostgreSQL schema and migration history. The action requires an authenticated administrator, the exact confirmation phrase, and the existing `FIRST_ADMIN_BOOTSTRAP_PASSWORD`.

After a reset, every existing login token is invalidated and the application returns to `/setup-admin`. Use the same bootstrap password to configure a new first administrator. Create a database backup before using this action.

## Database administration

Sign in to pgAdmin with `PGADMIN_DEFAULT_EMAIL` and `PGADMIN_DEFAULT_PASSWORD` from `.env`, then register the database server with:

- Host name/address: `db`
- Port: `5432`
- Maintenance database: the `POSTGRES_DB` value
- Username: the `POSTGRES_USER` value
- Password: the `POSTGRES_PASSWORD` value

Use `db`, not `localhost`, because pgAdmin and PostgreSQL communicate over the internal Compose network.

## Backup

Load the database variables into the current shell, then create a plain SQL backup:

```sh
set -a
. ./.env
set +a
docker exec shop-pos-db-1 pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql
```

Compose normally derives the container prefix from the repository directory. If the database container has a different generated name, use the portable equivalent:

```sh
docker compose exec -T db pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql
```

Store `backup.sql` outside the server and protect it as sensitive data.

## Smoke test

With the stack running:

```sh
./scripts/smoke.sh
```

The script waits for `/health`, signs in as the administrator, then verifies the products and insights dashboard endpoints. If the initial administrator credentials have been changed, provide them only for the current command:

```sh
SMOKE_ADMIN_USERNAME='owner' SMOKE_ADMIN_PASSWORD='your-password' ./scripts/smoke.sh
```

## Development checks

Run backend route sanity checks:

```sh
cd backend
npm ci
npm test
```

Build the frontend:

```sh
cd frontend
npm ci
npm run build
```

## Repository layout

```text
shop-pos/
├── backend/          Fastify API, migrations, and route tests
├── frontend/         React/Vite single-page application
├── scripts/          Operational smoke checks
├── .env.example      Environment template
├── docker-compose.yml
└── README.md
```

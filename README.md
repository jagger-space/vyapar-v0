# Shop POS

`shop-pos` is a JavaScript monorepo for a LAN-hosted point-of-sale application. It contains a Fastify API, a React/Vite frontend, PostgreSQL, and production-oriented Docker images.

## Requirements

- Docker Engine with Docker Compose v2
- Node.js 20+ and npm (only needed for local development)

## Run with Docker

1. Create your local environment file:

   ```sh
   cp .env.example .env
   ```

2. Replace the example database password and JWT secret in `.env`.

3. Build and start the stack:

   ```sh
   docker compose up --build
   ```

4. Open the application from a machine on the same LAN:

   - Web UI: `http://<host-ip>:8080`
   - API health endpoint: `http://<host-ip>:4000/health`
   - Proxied health endpoint: `http://<host-ip>:8080/api/health`

The frontend image contains all browser assets. It does not load scripts, fonts, or styles from a CDN.

## Local development

Start PostgreSQL first, or provide a reachable `DATABASE_URL`. The example URL uses the Docker hostname `db`; change it to `localhost` when running the API directly on the host.

```sh
cd backend
npm ci
npm run dev
```

In a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Vite serves the frontend at `http://localhost:5173` and proxies `/api` requests to the API at `http://localhost:4000`.

## Repository layout

```text
shop-pos/
├── backend/       Fastify API and SQL migrations
├── frontend/      React/Vite single-page application
├── .env.example   Environment variable template
└── docker-compose.yml
```

Place backend modules in the existing `routes`, `plugins`, `services`, `utils`, and `db` folders. Place frontend code in `api`, `components`, `pages`, `contexts`, `layouts`, and `hooks`. Add ordered SQL files to `backend/migrations`.

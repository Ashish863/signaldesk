# # SignalDesk

A local incident-response and service-monitoring lab built to demonstrate how backend systems behave during failures and recovery.

## Features

- HTTP health checks with timeouts and latency measurement
- Incident opening after two consecutive failures and resolution after two healthy checks
- PostgreSQL persistence, transactional incident updates and idempotent report submission
- WebSocket-driven React updates with automatic reconnection
- Repeatable local fault scenarios and diagnostic history
- Docker Compose deployment with an Nginx gateway

## Architecture

```text
Browser --> Nginx :8082 --> Express API :3001 --> PostgreSQL
                |                ^
                |                |
                +-- WebSocket    |
                                 |
                      Checker --> Lab target :3000
```

Only the Nginx gateway publishes a host port. The API, database and target communicate inside the Compose network.

## Quick start

Requirements: Docker with Docker Compose, Git, and a terminal (Ubuntu WSL works on Windows).

```bash
git clone https://github.com/Ashish863/signaldesk.git
cd signaldesk
cp .env.compose.example .env.compose
```

Edit `.env.compose` and choose two different local passwords. Do not commit the configured file.

```bash
docker build -t signaldesk-backend:local .
docker compose --env-file .env.compose up -d --build gateway target
docker compose --env-file .env.compose ps
```

Open http://localhost:8082. Run one check:

```bash
docker compose --env-file .env.compose run --rm --no-deps checker
```

The dashboard should update automatically when the API saves the report.

## Incident demonstration

Start with a healthy result and no open incident. Stop only the target, not the monitoring API:

```bash
docker compose --env-file .env.compose stop target
docker compose --env-file .env.compose run --rm --no-deps checker
docker compose --env-file .env.compose run --rm --no-deps checker
```

The second failure opens an incident while the dashboard remains connected.

```bash
docker compose --env-file .env.compose start target
docker compose --env-file .env.compose run --rm --no-deps checker
docker compose --env-file .env.compose run --rm --no-deps checker
```

The second healthy report resolves the same incident.

The lab also supports `--slow` and `--dependency-down` when invoking `node checker/check.js`. These demonstrate request timeout and an actual HTTP 503 response respectively.

## Stop the lab

```bash
docker compose --env-file .env.compose down
```

The PostgreSQL named volume preserves history. Do not add `-v` unless you intentionally want to delete that data.

## Verified behavior

| Test | Observed result |
| --- | --- |
| Duplicate report UUID | Same database record returned |
| Two failed checks | One incident opened |
| Two healthy checks | Same incident resolved |
| API restart | Dashboard reconnects |
| Laptop shutdown | Saved Compose database history survived |
| Containerized outage | Live dashboard showed timeout and recovery |

## Scope

SignalDesk is a local single-target learning lab, not a production monitoring or alerting service. The documented Docker workflow has been verified in the development checkout; a fresh-clone smoke test is the next acceptance step.
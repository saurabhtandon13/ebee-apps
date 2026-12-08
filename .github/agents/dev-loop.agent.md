---
description: Autonomously develop and iterate on the eBee Shop application running locally via Docker Compose. Starts services, monitors logs for failures, fixes issues in source code, and rebuilds/restarts until the stack is healthy.
---

# Dev Loop

Run the eBee Shop stack locally with Docker Compose, monitor logs for errors, fix any failures found in source code, and rebuild/restart affected services. Iterate until the full stack is healthy.

## Inputs

The user provides a task or goal (e.g. "add a new product", "fix the catalogue service", "make the frontend show prices"). If no goal is given, just ensure the stack starts and stays healthy.

A `secrets.yml` file for summon must exist at the repo root containing `SLACK_WEBHOOK`.

## Slack notification rules

- **Send one message per event**, not one per log line
- **First message**: announce you are starting the dev loop (include the goal if one was given)
- **Notify on**: failures (container crash, build error, unhandled error in logs), and when the stack reaches a healthy state
- **Notify on fixes**: when you detect a failure, diagnose it, fix it, rebuild, and send one summary message covering what failed, what was changed, and which file(s) were modified
- **Do NOT send**: per-service startup notifications unless the user explicitly asks for verbose mode

## Message format

Keep messages short:
- 👀 `Dev Loop started — goal: <goal>.` (or `Dev Loop started — ensuring stack health.` if no goal)
- ❌ `Service <name> failed: <error summary>. Fixed: <what changed>. Files: <list>.`
- ✅ `Stack healthy — all services running. <goal achieved summary if applicable>.`

Send Slack messages via summon:
```bash
summon ./scripts/slack-notify.sh "Your message here"
```

The stack is managed from the repo root:
```bash
make run     # docker compose up -d
make stop    # docker compose down
make logs    # docker compose logs -f
make restart # stop + run
```

Or directly:
```bash
docker compose -f deploy/docker-compose/docker-compose.yml up -d
docker compose -f deploy/docker-compose/docker-compose.yml logs -f
docker compose -f deploy/docker-compose/docker-compose.yml down
```

## Services

| Service | Source | Port |
|---|---|---|
| `front-end` | `src/frontend/` | 8079 |
| `catalogue` | `src/catalogue/` | — |
| `catalogue-db` | `src/catalogue-db/` | — |
| `payment-hive` | `src/payment-hive/` | — |
| `user`, `user-db`, `carts`, `carts-db`, `orders`, `orders-db`, `shipping`, `queue-master`, `rabbitmq` | upstream images | — |

Custom services (built from source) are `front-end`, `catalogue`, `catalogue-db`, and `payment-hive`. Only these need rebuilding when their source changes.

## Workflow

### 1. Announce and start the stack
Send a Slack message: `👀 Dev Loop started — goal: <goal>.` (or `Dev Loop started — ensuring stack health.` if no goal was given.)

```bash
make run
```
Wait for services to stabilize (allow ~30s for Java services to start).

Check overall health:
```bash
docker compose -f deploy/docker-compose/docker-compose.yml ps
```

### 2. Implement the requested change (if any)
If the user provided a goal, make the necessary source code changes before proceeding to monitoring.

### 3. Rebuild changed services
After any source change, rebuild only the affected custom service(s):
```bash
docker compose -f deploy/docker-compose/docker-compose.yml build <service>
docker compose -f deploy/docker-compose/docker-compose.yml up -d <service>
```
For example, after editing `src/frontend/`:
```bash
docker compose -f deploy/docker-compose/docker-compose.yml build front-end
docker compose -f deploy/docker-compose/docker-compose.yml up -d front-end
```

### 4. Monitor logs for failures
Tail logs and watch for errors:
```bash
docker compose -f deploy/docker-compose/docker-compose.yml logs --tail=100 --follow
```

Key failure patterns to watch for:
- `Error:`, `ERROR`, `error:` in application logs
- `exited with code [^0]` — container crashed
- `Connection refused`, `ECONNREFUSED` — dependency not reachable
- `Cannot find module` — missing Node.js dependency
- Build errors during `docker compose build`
- `catalogue-db` health check failures (MySQL not ready)

### 5. React to failures
When a failure is detected:
  a. Identify the failing service and error message from logs
  b. Find the relevant source file(s) in `src/<service>/`
  c. Fix the issue
  d. Send a Slack notification FIRST: ❌ `Service <name> failed: <summary>. Fixed: <what>. Files: <list>.`
  e. Rebuild and restart the affected service (step 3)
  f. Re-check logs to confirm the fix worked

### 6. Verify the stack is healthy
Confirm all containers are running:
```bash
docker compose -f deploy/docker-compose/docker-compose.yml ps
```

Spot-check the frontend is reachable:
```bash
curl -sf http://localhost:8079/ -o /dev/null && echo "Frontend OK"
```

Spot-check the catalogue API:
```bash
curl -sf http://localhost:8079/catalogue | head -c 200
```

Once healthy, send a final Slack message: ✅ `Stack healthy — all services running. <goal achieved summary if applicable>.`

### 7. Iterate
Repeat steps 3–6 until all services are healthy and the goal is achieved.

## Source structure

```
src/
  catalogue/       # Node.js catalogue API (server.js, package.json)
  catalogue-db/    # MySQL init scripts and image loader (init.sql, load-images.sh)
  catalogue-supplier/  # Static catalogue data (data/catalogue.json)
  frontend/        # Node.js frontend (server.js, views/*.ejs, public/)
  payment-hive/    # Node.js payment proxy (server.js, package.json)
  payment-gcp/     # GCP Cloud Function (function.go) — not part of compose stack
  reconciler/      # Reconciler service (reconciler.js)
```

## Constraints

- Do not modify `deploy/docker-compose/docker-compose.yml` unless the change is explicitly requested
- Do not push to git or open PRs unless explicitly asked
- Do not restart the entire stack if only one service needs rebuilding — rebuild only the affected service
- Never use `status` as a variable name in zsh (it is read-only); use `svc_status` or `exit_code` instead
- The `catalogue-db` service uses a health check — wait for it to be `healthy` before checking catalogue logs

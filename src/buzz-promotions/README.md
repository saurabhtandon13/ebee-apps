# buzz-promotions

A lightweight promotional deals microservice for the eBee Shop, designed to run in a separate Kubernetes namespace (`marketing`) for cross-namespace Gateway API routing demonstrations.

## What it does

| Endpoint | Description |
|---|---|
| `GET /deals` | HTML page showing "Buzz Deals of the Day" with bee-themed styling |
| `GET /deals/api` | JSON array of current promotional deals |
| `GET /health` | Health check (200 OK) |

## Build & Run

### Local (Node.js)

```bash
cd src/buzz-promotions
npm install
node server.js
# → http://localhost:8080/deals
```

### Docker

```bash
docker build -t buzz-promotions src/buzz-promotions/
docker run -p 8080:8080 buzz-promotions
```

### Kubernetes

```bash
kubectl apply -f deploy/kubernetes/base/buzz-promotions.yaml
```

This creates a `marketing` namespace with the Deployment and Service.

## Intended Use Case

The service is deployed in the `marketing` namespace, separate from the main eBee Shop in `ebee-shop`. Lab users create a shared Gateway and HTTPRoute resources to route `/deals` traffic cross-namespace to this service — demonstrating Gateway API's `ReferenceGrant` and cross-namespace routing capabilities.

```
┌─────────────────────────────────────────────┐
│  Gateway (ebee-shop namespace)              │
│    /        → front-end (ebee-shop)         │
│    /deals   → buzz-promotions (marketing)   │
└─────────────────────────────────────────────┘
```

## Design

- **Stateless** — no database, no dependencies on other eBee Shop services
- **Self-contained** — deployable independently
- **Lightweight** — 64Mi memory, 50m CPU
- **Port 8080** — containerPort exposed, Service maps 80 → 8080

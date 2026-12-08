# Multi-Cluster Deployment with Cilium Cluster Mesh

This guide shows how to deploy eBee Shop split across two clusters connected by Cilium Cluster Mesh — databases on one cluster (backend), application services on another (frontend).

## Architecture

```
┌─────────────────────────┐          ┌─────────────────────────┐
│  Backend Cluster (EKS)  │          │  Frontend Cluster (AKS) │
│                         │          │                         │
│  catalogue-db (MySQL)   │◄─────────│  front-end              │
│  user-db (MongoDB)      │  Cluster │  catalogue              │
│  carts-db (MongoDB)     │   Mesh   │  user / carts / orders  │
│  orders-db (MongoDB)    │  (ghost  │  payment / shipping     │
│  rabbitmq               │  svcs)   │  queue-master           │
└─────────────────────────┘          └─────────────────────────┘
```

## Prerequisites

- Two Kubernetes clusters with Cilium installed
- Cilium Cluster Mesh enabled (`clustermesh.useAPIServer=true`)
- Clusters connected via `cilium clustermesh connect`

## Deploy

### 1. Backend cluster (databases)

```bash
kubectl --context backend apply -f deploy/kubernetes/base/namespace.yaml
kubectl --context backend apply -f deploy/kubernetes/base/databases.yaml
```

### 2. Frontend cluster (app services + ghost services)

```bash
kubectl --context frontend apply -k deploy/kubernetes/overlays/multi-cluster/
```

The ghost services (headless services with no selector + `service.cilium.io/global: "true"`) route database traffic transparently to the backend cluster via Cluster Mesh.

### 3. Verify

```bash
# Check pods on frontend cluster can reach databases on backend
kubectl --context frontend -n ebee-shop exec deploy/catalogue -- \
  sh -c 'nc -zv catalogue-db 3306'
```

## How It Works

Ghost services are Kubernetes Services with:
- **No selector** (no local pods to match)
- `service.cilium.io/global: "true"` annotation

When Cilium Cluster Mesh sees a global service with no local endpoints, it routes traffic to the remote cluster where real pods exist. This gives you transparent cross-cluster service discovery using standard Kubernetes DNS names.

## GDPR / Data Sovereignty Use Case

A common reason for this split:
- **Databases** in an EU region (data sovereignty, GDPR Article 44+)
- **Application services** deployed regionally for low latency

The app services call databases by DNS name (`catalogue-db`, `user-db`, etc.) without knowing they're on a different cluster. Cilium handles the cross-cluster routing transparently.

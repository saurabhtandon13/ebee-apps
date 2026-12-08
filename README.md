# eBee Shop

A bee-themed microservices e-commerce demo application designed for demonstrating cloud-native networking, service mesh, and multi-cluster architectures.

Built on a microservices architecture inspired by [Weaveworks Sock Shop](https://github.com/microservices-demo/microservices-demo), **eBee Shop** features custom branding with a bee/eBPF theme, honeycomb-inspired UI, and bee-related products.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (Node.js)                        │
│                     Port 8079 - Web UI                          │
└────────┬──────────┬──────────┬──────────┬───────────────────────┘
         │          │          │          │
    ┌────▼───┐ ┌───▼────┐ ┌──▼───┐ ┌───▼────┐
    │catalogue│ │  user  │ │carts │ │ orders │
    │  (Go)  │ │  (Go)  │ │ (Go) │ │ (Java) │
    │ :80    │ │  :80   │ │ :80  │ │  :80   │
    └────┬───┘ └───┬────┘ └──┬───┘ └───┬────┘
         │          │          │     ┌───┼────────┐
    ┌────▼─────┐┌──▼───┐┌───▼────┐│┌──▼─────┐┌─▼────────┐
    │catalogue-│ │user- ││carts-  ││ │payment ││ shipping │
    │  db      │ │ db   ││  db    ││ │ (Go)   ││  (Java)  │
    │ (MySQL)  │ │(Mongo)││(Mongo) ││ │  :80   ││   :80    │
    │  :3306   │ │:27017 ││:27017  ││ └────────┘└────┬─────┘
    └──────────┘ └──────┘└────────┘│                  │
                                    │          ┌──────▼──────┐
                              ┌────▼─────┐    │ queue-master │
                              │ orders-db │    │   (Java)    │
                              │ (MongoDB) │    └──────┬──────┘
                              │  :27017   │           │
                              └───────────┘    ┌──────▼──────┐
                                               │  rabbitmq   │
                                               │   :5672     │
                                               └─────────────┘
```

## Services

| Service | Language | Port | Description |
|---------|----------|------|-------------|
| front-end | Node.js | 8079 | Web storefront with honeycomb theme |
| catalogue | Go | 80 | Product catalog (reads from MySQL) |
| user | Go | 80 | User accounts and authentication |
| carts | Go | 80 | Shopping cart management |
| orders | Java | 80 | Order processing |
| payment | Go | 80 | Payment processing (mock) |
| shipping | Java | 80 | Shipping calculation |
| queue-master | Java | 80 | Order queue consumer |
| catalogue-db | MySQL | 3306 | Product catalog database |
| user-db | MongoDB | 27017 | User account storage |
| carts-db | MongoDB | 27017 | Cart data storage |
| orders-db | MongoDB | 27017 | Order history storage |
| rabbitmq | RabbitMQ | 5672 | Message queue for async order processing |

## Products

The eBee Shop sells bee-themed, eBPF/cloud-native merchandise:

| # | Product | Description | Price |
|---|---------|-------------|-------|
| 1 | Honeycomb Hex Mug | Hexagonal ceramic mug with "kubectl get honey" | $18.99 |
| 2 | eBPF Bee Scarf | Knitted scarf in purple/gold with eBPF bee logo | $24.99 |
| 3 | Cilium Bee Plushie | Soft plush Cilium bee mascot | $29.99 |
| 4 | Hive Mind T-Shirt | "My other cluster is a hive" tee | $22.99 |
| 5 | Kernel Honey Jar | Artisan honey in hexagonal jar | $14.99 |
| 6 | Bee-PF Hoodie | Premium hoodie with eBPF bee embroidery | $49.99 |
| 7 | Pollinator Sticker Pack | 10 die-cut bee/networking stickers | $9.99 |
| 8 | Honeycomb Coaster Set | Set of 6 hexagonal cork coasters | $16.99 |
| 9 | Queen Bee Pin | Enamel pin with crown and antenna | $12.99 |
| 10 | Swarm Socks | Striped bee-pattern socks (black/yellow) | $11.99 |

## Quick Start

### Docker Compose (single machine)

```bash
docker compose -f deploy/docker-compose/docker-compose.yml up -d
```

Access the shop at http://localhost:8079

### Kubernetes (single cluster)

```bash
kubectl create namespace ebee-shop
kubectl apply -k deploy/kubernetes/base
```

### Kubernetes (multi-cluster with Cilium Cluster Mesh)

See [docs/multi-cluster.md](docs/multi-cluster.md) for deploying databases and app services on separate clusters connected via Cilium Cluster Mesh.

## Use Cases

This demo app is designed for showcasing:

- **Service Mesh**: Visualize inter-service communication patterns
- **Network Policies**: Enforce per-service access control (catalogue→catalogue-db only)
- **Multi-cluster**: Split databases and app services across clusters (GDPR, data sovereignty)
- **Egress Gateway**: Route external API calls through a stable IP
- **Observability**: Distributed tracing, metrics, and flow visualization
- **Load Balancing**: Global server load balancing with geo-routing

## Container Images

Pre-built images are available at `ghcr.io/isovalent/ebee-shop/<service>:latest`.

To build locally:

```bash
# Build all services
make build

# Build specific service
make build-frontend
make build-catalogue
```

## Development

```bash
# Install frontend dependencies
cd src/frontend && npm install

# Run frontend in dev mode
cd src/frontend && npm run dev

# Run catalogue service
cd src/catalogue && go run .
```

## License

Apache License 2.0

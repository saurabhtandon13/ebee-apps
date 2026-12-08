REGISTRY ?= ghcr.io/isovalent/ebee-shop
TAG ?= latest
PLATFORMS ?= linux/amd64,linux/arm64
BUILDER ?= ebee-shop-builder

.PHONY: buildx-builder build build-frontend build-catalogue-db build-payment-hive build-buzz-promotions push push-frontend push-catalogue-db push-payment-hive push-buzz-promotions deploy-payment-gcp run stop

# Multi-arch builds require buildx. `build` targets build+push in one step
# because the manifest list can only be assembled via the registry.

buildx-builder:
	@docker buildx inspect $(BUILDER) >/dev/null 2>&1 || \
		docker buildx create --name $(BUILDER) --driver docker-container --use
	@docker buildx use $(BUILDER)

build: build-frontend build-catalogue-db build-payment-hive build-buzz-promotions

build-frontend: buildx-builder
	docker buildx build --platform $(PLATFORMS) \
		-t $(REGISTRY)/front-end:$(TAG) --push src/frontend/

build-catalogue-db: buildx-builder
	docker buildx build --platform $(PLATFORMS) \
		-t $(REGISTRY)/catalogue-db:$(TAG) --push src/catalogue-db/

build-payment-hive: buildx-builder
	docker buildx build --platform $(PLATFORMS) \
		-t $(REGISTRY)/payment-hive:$(TAG) --push src/payment-hive/

build-buzz-promotions: buildx-builder
	docker buildx build --platform $(PLATFORMS) \
		-t $(REGISTRY)/buzz-promotions:$(TAG) --push src/buzz-promotions/

# `push` is now a no-op alias: buildx pushes during the build step.
push: build
push-frontend: build-frontend
push-catalogue-db: build-catalogue-db
push-payment-hive: build-payment-hive
push-buzz-promotions: build-buzz-promotions

deploy-payment-gcp:
	cd src/payment-gcp && ./deploy.sh

run:
	docker compose -f deploy/docker-compose/docker-compose.yml up -d

stop:
	docker compose -f deploy/docker-compose/docker-compose.yml down

logs:
	docker compose -f deploy/docker-compose/docker-compose.yml logs -f

restart: stop run

#!/bin/bash
set -euo pipefail

GCP_PROJECT="${GCP_PROJECT:-gcp-isovalentmarket-nprd-33910}"
REGION="${REGION:-europe-west1}"

FUNCTION="ebee-shop-payment-hive"
ENTRYPOINT="PaymentGCP"
SECRETS="ADMIN_KEY=ebee-shop-payment-hive-psk:latest"
ENV_VARS="FIRESTORE_COLLECTION=ebee-shop-payment-sessions"

AUTH_FLAG="--allow-unauthenticated"
LABELS="intended_public=true,non_native_auth=true"

gcloud functions deploy "${FUNCTION}" \
  --project="$GCP_PROJECT" \
  --gen2 --runtime=go125 --region="$REGION" --source=. \
  --entry-point="$ENTRYPOINT" --trigger-http \
  ${AUTH_FLAG} \
  --set-secrets="$SECRETS" \
  --set-env-vars="$ENV_VARS" \
  --update-labels="$LABELS"

# Ensure unauthenticated access is granted on the underlying Cloud Run service
# (--allow-unauthenticated can be silently overridden by org policies)
gcloud functions add-invoker-policy-binding "${FUNCTION}" \
  --project="$GCP_PROJECT" \
  --region="$REGION" \
  --member="allUsers"

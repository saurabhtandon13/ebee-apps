#!/bin/bash
# Load product images into the image table
# Runs as part of docker-entrypoint-initdb.d

set -e

IMAGES_DIR="/docker-entrypoint-initdb.d/images"

if [ ! -d "$IMAGES_DIR" ]; then
  echo "No images directory found at $IMAGES_DIR, skipping image load."
  exit 0
fi

echo "Loading product images into database..."

for img in "$IMAGES_DIR"/*.png; do
  [ -f "$img" ] || continue
  filename=$(basename "$img")
  echo "  Loading $filename..."
  # Use hex encoding to safely insert binary data
  hex=$(xxd -p "$img" | tr -d '\n')
  mysql -u root -p"$MYSQL_ROOT_PASSWORD" socksdb -e \
    "INSERT INTO image (image_id, data, content_type) VALUES ('$filename', X'$hex', 'image/png') ON DUPLICATE KEY UPDATE data=VALUES(data);"
done

echo "Done loading $(ls "$IMAGES_DIR"/*.png 2>/dev/null | wc -l) images."

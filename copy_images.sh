#!/bin/bash
set -e

PRODUCTS_DIR="/Users/raphink/src/github.com/isovalent/instruqt/ebee-shop/images/products"
MANUAL="/Users/raphink/src/github.com/isovalent/instruqt/shop-images/manual"
SHOP="/Users/raphink/src/github.com/isovalent/instruqt/shop-images"

# Clean existing images
rm -f "$PRODUCTS_DIR"/*.png

# Copy manual/ product images (image_url_1)
cp "$MANUAL/page_1.png" "$PRODUCTS_DIR/product_1.png"
cp "$MANUAL/page_2_low-2.png" "$PRODUCTS_DIR/product_2.png"
cp "$MANUAL/page_3.png" "$PRODUCTS_DIR/product_3.png"
cp "$MANUAL/page_4.png" "$PRODUCTS_DIR/product_4.png"
cp "$MANUAL/page_6_low-2.png" "$PRODUCTS_DIR/product_6.png"
cp "$MANUAL/page_7.png" "$PRODUCTS_DIR/product_7.png"
cp "$MANUAL/page_8.png" "$PRODUCTS_DIR/product_8.png"
cp "$MANUAL/page_9.png" "$PRODUCTS_DIR/product_9.png"
cp "$MANUAL/page_10.png" "$PRODUCTS_DIR/product_10.png"
cp "$MANUAL/page_11_low-3.png" "$PRODUCTS_DIR/product_11.png"
cp "$MANUAL/page_12.png" "$PRODUCTS_DIR/product_12.png"
cp "$MANUAL/page_13.png" "$PRODUCTS_DIR/product_13.png"
cp "$MANUAL/page_14.png" "$PRODUCTS_DIR/product_14.png"
cp "$MANUAL/page_15.png" "$PRODUCTS_DIR/product_15.png"
cp "$MANUAL/page_16.png" "$PRODUCTS_DIR/product_16.png"
cp "$MANUAL/page_17.png" "$PRODUCTS_DIR/product_17.png"
cp "$MANUAL/page_18.png" "$PRODUCTS_DIR/product_18.png"
cp "$MANUAL/page_19_low-3.png" "$PRODUCTS_DIR/product_19.png"
cp "$MANUAL/page_20_low-3.png" "$PRODUCTS_DIR/product_20.png"

# Copy last version of 101-120 lifestyle images (image_url_2)
cp "$SHOP/page_101_low-2.png" "$PRODUCTS_DIR/product_1_lifestyle.png"
cp "$SHOP/page_102_low-3.png" "$PRODUCTS_DIR/product_2_lifestyle.png"
cp "$SHOP/page_103_low-2.png" "$PRODUCTS_DIR/product_3_lifestyle.png"
cp "$SHOP/page_104_low-2.png" "$PRODUCTS_DIR/product_4_lifestyle.png"
cp "$SHOP/page_106_low-2.png" "$PRODUCTS_DIR/product_6_lifestyle.png"
cp "$SHOP/page_107_low-2.png" "$PRODUCTS_DIR/product_7_lifestyle.png"
cp "$SHOP/page_108_low-2.png" "$PRODUCTS_DIR/product_8_lifestyle.png"
cp "$SHOP/page_109_low-2.png" "$PRODUCTS_DIR/product_9_lifestyle.png"
cp "$SHOP/page_110_low-2.png" "$PRODUCTS_DIR/product_10_lifestyle.png"
cp "$SHOP/page_111_low-2.png" "$PRODUCTS_DIR/product_11_lifestyle.png"
cp "$SHOP/page_112_low-2.png" "$PRODUCTS_DIR/product_12_lifestyle.png"
cp "$SHOP/page_113_low-6.png" "$PRODUCTS_DIR/product_13_lifestyle.png"
cp "$SHOP/page_114_low-3.png" "$PRODUCTS_DIR/product_14_lifestyle.png"
cp "$SHOP/page_115_low-2.png" "$PRODUCTS_DIR/product_15_lifestyle.png"
cp "$SHOP/page_116_low-2.png" "$PRODUCTS_DIR/product_16_lifestyle.png"
cp "$SHOP/page_117_low-2.png" "$PRODUCTS_DIR/product_17_lifestyle.png"
cp "$SHOP/page_118_low-2.png" "$PRODUCTS_DIR/product_18_lifestyle.png"
cp "$SHOP/page_119_low-5.png" "$PRODUCTS_DIR/product_19_lifestyle.png"
cp "$SHOP/page_120_low-2.png" "$PRODUCTS_DIR/product_20_lifestyle.png"

echo "Done! Copied $(ls "$PRODUCTS_DIR"/*.png | wc -l) images"
ls "$PRODUCTS_DIR"/*.png | sort

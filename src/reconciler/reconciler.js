const axios = require('axios');
const mysql = require('mysql2/promise');

// Configuration
const SUPPLIER_URL = process.env.SUPPLIER_URL || 'http://catalogue-supplier:8080';
const MYSQL_HOST = process.env.MYSQL_HOST || 'catalogue-db';
const MYSQL_PORT = parseInt(process.env.MYSQL_PORT || '3306');
const MYSQL_USER = process.env.MYSQL_USER || 'catalogue_user';
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || 'default_password';
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'socksdb';
const SYNC_INTERVAL = parseInt(process.env.SYNC_INTERVAL || '60') * 1000; // seconds → ms
const RUN_ONCE = process.env.RUN_ONCE === 'true';

async function getConnection() {
  return mysql.createConnection({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE,
  });
}

async function fetchCatalogue() {
  console.log(`Fetching catalogue from ${SUPPLIER_URL}/api/catalogue`);
  const response = await axios.get(`${SUPPLIER_URL}/api/catalogue`, { timeout: 30000 });
  return response.data;
}

async function fetchImage(filename) {
  const url = `${SUPPLIER_URL}/api/images/${filename}`;
  const response = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000 });
  return Buffer.from(response.data);
}

async function syncCatalogue() {
  let conn;
  try {
    console.log('Starting catalogue sync...');
    const products = await fetchCatalogue();
    console.log(`Fetched ${products.length} products from supplier`);

    conn = await getConnection();

    // Ensure tables exist
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS sock (
        sock_id VARCHAR(40) NOT NULL PRIMARY KEY,
        name VARCHAR(100),
        description VARCHAR(500),
        price FLOAT,
        count INT,
        image_url_1 VARCHAR(200),
        image_url_2 VARCHAR(200)
      )
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS tag (
        tag_id MEDIUMINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(40)
      )
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS sock_tag (
        sock_id VARCHAR(40),
        tag_id MEDIUMINT
      )
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS image (
        image_id VARCHAR(200) NOT NULL PRIMARY KEY,
        data LONGBLOB NOT NULL,
        content_type VARCHAR(50) DEFAULT 'image/png',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Sync products
    for (const product of products) {
      const imageUrl1 = product.imageUrl[0] || '';
      const imageUrl2 = product.imageUrl[1] || imageUrl1;

      await conn.execute(
        `REPLACE INTO sock (sock_id, name, description, price, count, image_url_1, image_url_2)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [product.id, product.name, product.description, product.price, product.count, imageUrl1, imageUrl2]
      );

      // Sync tags
      for (const tagName of product.tag || []) {
        // Ensure tag exists
        await conn.execute(`INSERT IGNORE INTO tag (name) VALUES (?)`, [tagName]);
        const [rows] = await conn.execute(`SELECT tag_id FROM tag WHERE name = ?`, [tagName]);
        if (rows.length > 0) {
          const tagId = rows[0].tag_id;
          // Check if relationship exists
          const [existing] = await conn.execute(
            `SELECT 1 FROM sock_tag WHERE sock_id = ? AND tag_id = ?`,
            [product.id, tagId]
          );
          if (existing.length === 0) {
            await conn.execute(`INSERT INTO sock_tag (sock_id, tag_id) VALUES (?, ?)`, [product.id, tagId]);
          }
        }
      }

      // Download and store images
      for (const imageFile of product.imageUrl) {
        try {
          const [existing] = await conn.execute(
            `SELECT image_id FROM image WHERE image_id = ?`, [imageFile]
          );
          if (existing.length === 0) {
            console.log(`  Downloading image: ${imageFile}`);
            const imageData = await fetchImage(imageFile);
            await conn.execute(
              `REPLACE INTO image (image_id, data, content_type) VALUES (?, ?, 'image/png')`,
              [imageFile, imageData]
            );
          }
        } catch (err) {
          console.error(`  Failed to download image ${imageFile}: ${err.message}`);
        }
      }
    }

    console.log(`Sync complete: ${products.length} products synced`);
  } catch (err) {
    console.error(`Sync failed: ${err.message}`);
    if (err.response) {
      console.error(`  HTTP ${err.response.status}: ${JSON.stringify(err.response.data)}`);
    }
  } finally {
    if (conn) await conn.end();
  }
}

async function main() {
  console.log('eBee Shop Catalogue Reconciler');
  console.log(`  Supplier URL: ${SUPPLIER_URL}`);
  console.log(`  MySQL: ${MYSQL_USER}@${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DATABASE}`);
  console.log(`  Sync interval: ${SYNC_INTERVAL / 1000}s`);
  console.log(`  Run once: ${RUN_ONCE}`);

  // Initial sync
  await syncCatalogue();

  if (!RUN_ONCE) {
    // Periodic sync
    setInterval(syncCatalogue, SYNC_INTERVAL);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

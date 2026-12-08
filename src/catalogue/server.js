const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 80;
const MYSQL_HOST = process.env.MYSQL_DB_HOST || 'catalogue-db';
const MYSQL_PORT = parseInt(process.env.MYSQL_DB_PORT || '3306');
const MYSQL_USER = process.env.MYSQL_DB_USER || 'catalogue_user';
const MYSQL_PASSWORD = process.env.MYSQL_DB_PASSWORD || 'default_password';
const MYSQL_DATABASE = process.env.MYSQL_DB_DATABASE || 'socksdb';

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: MYSQL_HOST,
      port: MYSQL_PORT,
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
    });
  }
  return pool;
}

// Health check
app.get('/health', async (req, res) => {
  try {
    const conn = await getPool().getConnection();
    await conn.ping();
    conn.release();
    res.json({ status: 'ok', service: 'catalogue' });
  } catch (err) {
    res.status(503).json({ status: 'error', message: err.message });
  }
});

// List products with pagination and tag filtering
app.get('/catalogue', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const size = parseInt(req.query.size) || 10;
    const tags = req.query.tags ? req.query.tags.split(',') : null;
    const offset = (page - 1) * size;

    let query, params;

    if (tags && tags.length > 0) {
      query = `
        SELECT DISTINCT s.sock_id, s.name, s.description, s.price, s.count, s.image_url_1, s.image_url_2
        FROM sock s
        JOIN sock_tag st ON s.sock_id = st.sock_id
        JOIN tag t ON st.tag_id = t.tag_id
        WHERE t.name IN (${tags.map(() => '?').join(',')})
        ORDER BY s.name
        LIMIT ? OFFSET ?
      `;
      params = [...tags, size, offset];
    } else {
      query = `SELECT sock_id, name, description, price, count, image_url_1, image_url_2 FROM sock ORDER BY name LIMIT ? OFFSET ?`;
      params = [size, offset];
    }

    const [rows] = await getPool().query(query, params);

    // Get tags for each product
    const products = await Promise.all(rows.map(async (row) => {
      const [tagRows] = await getPool().query(
        `SELECT t.name FROM tag t JOIN sock_tag st ON t.tag_id = st.tag_id WHERE st.sock_id = ?`,
        [row.sock_id]
      );
      return {
        id: row.sock_id,
        name: row.name,
        description: row.description,
        price: row.price,
        count: row.count,
        imageUrl: [row.image_url_1, row.image_url_2].filter(Boolean),
        tag: tagRows.map(t => t.name),
      };
    }));

    res.json(products);
  } catch (err) {
    console.error('Error listing catalogue:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single product
app.get('/catalogue/:id', async (req, res) => {
  try {
    const [rows] = await getPool().query(
      `SELECT sock_id, name, description, price, count, image_url_1, image_url_2 FROM sock WHERE sock_id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const row = rows[0];
    const [tagRows] = await getPool().query(
      `SELECT t.name FROM tag t JOIN sock_tag st ON t.tag_id = st.tag_id WHERE st.sock_id = ?`,
      [row.sock_id]
    );

    res.json({
      id: row.sock_id,
      name: row.name,
      description: row.description,
      price: row.price,
      count: row.count,
      imageUrl: [row.image_url_1, row.image_url_2].filter(Boolean),
      tag: tagRows.map(t => t.name),
    });
  } catch (err) {
    console.error('Error fetching product:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Serve product images from DB
app.get('/catalogue/images/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const [rows] = await getPool().query(
      `SELECT data, content_type FROM image WHERE image_id = ?`,
      [filename]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Image not found' });
    }

    res.set('Content-Type', rows[0].content_type || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(rows[0].data);
  } catch (err) {
    console.error('Error serving image:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Count products
app.get('/catalogue/size', async (req, res) => {
  try {
    const tags = req.query.tags ? req.query.tags.split(',') : null;
    let query, params;

    if (tags && tags.length > 0) {
      query = `
        SELECT COUNT(DISTINCT s.sock_id) as count
        FROM sock s
        JOIN sock_tag st ON s.sock_id = st.sock_id
        JOIN tag t ON st.tag_id = t.tag_id
        WHERE t.name IN (${tags.map(() => '?').join(',')})
      `;
      params = tags;
    } else {
      query = `SELECT COUNT(*) as count FROM sock`;
      params = [];
    }

    const [rows] = await getPool().query(query, params);
    res.json({ size: rows[0].count });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List tags
app.get('/tags', async (req, res) => {
  try {
    const [rows] = await getPool().query(`SELECT name FROM tag ORDER BY name`);
    res.json({ tags: rows.map(r => r.name) });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Catalogue service listening on port ${PORT}`);
  console.log(`  MySQL: ${MYSQL_USER}@${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DATABASE}`);
});

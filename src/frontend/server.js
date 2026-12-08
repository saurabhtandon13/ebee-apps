const express = require('express');
const path = require('path');
const axios = require('axios');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const ejs = require('ejs');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 8079;

// Service endpoints (configurable via env vars)
const CATALOGUE_URL = process.env.CATALOGUE_URL || 'http://catalogue';
const USER_URL = process.env.USER_URL || 'http://user';
const CARTS_URL = process.env.CARTS_URL || 'http://carts';
const ORDERS_URL = process.env.ORDERS_URL || 'http://orders';
const PROMOTIONS_URL = process.env.PROMOTIONS_URL || ''; // optional — empty disables deals
const REGION = process.env.REGION || 'unknown';

// Middleware
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Layout helper
const layoutPath = path.join(__dirname, 'views', 'layout.ejs');
function renderWithLayout(res, view, data = {}) {
  const viewPath = path.join(__dirname, 'views', `${view}.ejs`);
  const viewData = { ...data, promotionsUrl: PROMOTIONS_URL };
  const body = ejs.render(fs.readFileSync(viewPath, 'utf8'), viewData);
  res.render('layout', { ...viewData, body, region: REGION });
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'frontend', timestamp: new Date().toISOString() });
});

// Auto-register a demo user on first visit
let demoCustomerId = null;
async function ensureCustomer() {
  if (demoCustomerId) return demoCustomerId;
  try {
    const reg = await axios.post(`${USER_URL}/register`, {
      username: 'ebee', password: 'buzz', email: 'ebee@hive.io',
      firstName: 'Busy', lastName: 'Bee'
    }, { timeout: 5000 });
    demoCustomerId = reg.data.id;
    // Add address and card
    await axios.post(`${USER_URL}/addresses`, {
      street: '1 Hive Lane', city: 'Beeville', postcode: 'BZ1 1AA',
      country: 'Honeyland', userID: demoCustomerId
    }, { timeout: 5000 });
    await axios.post(`${USER_URL}/cards`, {
      longNum: '1234567890123456', expires: '12/30', ccv: '123',
      userID: demoCustomerId
    }, { timeout: 5000 });
    console.log(`Demo customer registered: ${demoCustomerId}`);
  } catch (err) {
    // May already exist - try login
    try {
      const login = await axios.get(`${USER_URL}/login`, {
        auth: { username: 'ebee', password: 'buzz' }, timeout: 5000
      });
      demoCustomerId = login.data.user?.id || login.data.id;
      console.log(`Demo customer logged in: ${demoCustomerId}`);
    } catch (e) {
      console.error('Failed to ensure customer:', e.message);
    }
  }
  return demoCustomerId;
}

// Set customer cookie middleware - always use server's demo customer
app.use(async (req, res, next) => {
  const custId = await ensureCustomer();
  if (custId && req.cookies.customerId !== custId) {
    res.cookie('customerId', custId, { maxAge: 86400000 });
    req.cookies.customerId = custId;
  }
  next();
});

// Proxy product images from catalogue service (served from DB BLOBs)
app.get('/images/products/:filename', async (req, res) => {
  try {
    const response = await axios.get(
      `${CATALOGUE_URL}/catalogue/images/${req.params.filename}`,
      { responseType: 'arraybuffer', timeout: 10000 }
    );
    res.set('Content-Type', response.headers['content-type'] || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.from(response.data));
  } catch (err) {
    console.error(`Failed to proxy image ${req.params.filename}:`, err.message);
    res.status(404).send('Image not found');
  }
});

// Home page
app.get('/', async (req, res) => {
  try {
    const response = await axios.get(`${CATALOGUE_URL}/catalogue?size=100`, { timeout: 5000 });
    renderWithLayout(res, 'home', { products: response.data, page: 'home' });
  } catch (err) {
    console.error('Failed to fetch catalogue:', err.message);
    renderWithLayout(res, 'home', { products: [], page: 'home', error: 'Unable to load products. The catalogue service may be unavailable.' });
  }
});

// Product detail
app.get('/catalogue/:id', async (req, res) => {
  try {
    const response = await axios.get(`${CATALOGUE_URL}/catalogue/${req.params.id}`, { timeout: 5000 });
    renderWithLayout(res, 'product', { product: response.data, page: 'product' });
  } catch (err) {
    console.error('Failed to fetch product:', err.message);
    res.status(404);
    renderWithLayout(res, 'error', { message: 'Product not found', page: 'error' });
  }
});

// Cart page
app.get('/cart', async (req, res) => {
  const error = req.query.error ? { code: req.query.error, detail: req.query.detail || '' } : null;
  const addError = req.query.addError || null;
  try {
    const customerId = req.cookies.customerId || 'guest';
    const response = await axios.get(`${CARTS_URL}/carts/${customerId}/items`, { timeout: 5000 });
    const items = await Promise.all(response.data.map(async (item) => {
      try {
        const product = await axios.get(`${CATALOGUE_URL}/catalogue/${item.itemId}`, { timeout: 3000 });
        return { ...item, name: product.data.name, imageUrl: product.data.imageUrl };
      } catch {
        return { ...item, name: item.itemId, imageUrl: [] };
      }
    }));
    renderWithLayout(res, 'cart', { items, page: 'cart', error, addError });
  } catch (err) {
    console.error('Failed to fetch cart:', err.message);
    renderWithLayout(res, 'cart', { items: [], page: 'cart', error, addError });
  }
});

// Add to cart
app.post('/cart', async (req, res) => {
  try {
    const customerId = req.cookies.customerId || 'guest';
    await axios.post(`${CARTS_URL}/carts/${customerId}/items`, {
      itemId: req.body.id,
      quantity: 1,
      unitPrice: parseFloat(req.body.price)
    }, { timeout: 5000 });
    res.redirect('/cart');
  } catch (err) {
    console.error('Failed to add to cart:', err.message);
    res.redirect('/cart?addError=' + encodeURIComponent(err.message));
  }
});

// Delete from cart
app.post('/cart/delete', async (req, res) => {
  try {
    const customerId = req.cookies.customerId || 'guest';
    await axios.delete(`${CARTS_URL}/carts/${customerId}/items/${req.body.id}`, { timeout: 5000 });
  } catch (err) {
    console.error('Failed to remove from cart:', err.message);
  }
  res.redirect('/cart');
});

// Update cart item quantity
app.post('/cart/update', async (req, res) => {
  try {
    const customerId = req.cookies.customerId || 'guest';
    const targetItemId = req.body.itemId;
    const newQty = parseInt(req.body.quantity, 10);

    // Get all current items
    const resp = await axios.get(`${CARTS_URL}/carts/${customerId}/items`, { timeout: 5000 });
    const items = resp.data || [];

    // Delete entire cart and rebuild with updated quantities
    await axios.delete(`${CARTS_URL}/carts/${customerId}`, { timeout: 5000 });

    for (const item of items) {
      const qty = item.itemId === targetItemId ? newQty : item.quantity;
      if (qty > 0) {
        await axios.post(`${CARTS_URL}/carts/${customerId}/items`, {
          itemId: item.itemId,
          quantity: qty,
          unitPrice: item.unitPrice
        }, { timeout: 5000 });
      }
    }
  } catch (err) {
    console.error('Failed to update cart:', err.message);
  }
  res.redirect('/cart');
});

// Orders page
app.get('/orders', async (req, res) => {
  try {
    const customerId = req.cookies.customerId || 'guest';
    const response = await axios.get(`${ORDERS_URL}/orders/search/customerId?custId=${customerId}`, {
      headers: { 'Accept': 'application/json' },
      timeout: 5000
    });
    const orders = response.data._embedded?.customerOrders || response.data || [];
    // Enrich order items with product names from catalogue
    for (const order of orders) {
      if (order.items) {
        order.items = await Promise.all(order.items.map(async (item) => {
          try {
            const product = await axios.get(`${CATALOGUE_URL}/catalogue/${item.itemId}`, { timeout: 3000 });
            return { ...item, name: product.data.name };
          } catch {
            return { ...item, name: item.itemId };
          }
        }));
      }
    }
    renderWithLayout(res, 'orders', { orders, page: 'orders' });
  } catch (err) {
    console.error('Failed to fetch orders:', err.message);
    renderWithLayout(res, 'orders', { orders: [], page: 'orders' });
  }
});

// Place order — the weaveworks `orders` service internally calls the
// `payment` service (our payment-hive proxy → GCP) for authorisation.
app.post('/orders', async (req, res) => {
  try {
    const customerId = req.cookies.customerId || 'guest';

    // Best-effort: compute the total just for the confirmation page UX.
    let totalAmount = 0;
    try {
      const cartResp = await axios.get(`${CARTS_URL}/carts/${customerId}/items`, { timeout: 5000 });
      const cartItems = cartResp.data || [];
      totalAmount = cartItems.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
    } catch (err) {
      console.error('Failed to get cart:', err.message);
    }

    // Place order with weaveworks orders service (expects HATEOAS URLs).
    // Orders will call http://payment/paymentAuth internally and reject with
    // HTTP 406 (Not Acceptable) if the Hive Treasury declines.
    const orderResp = await axios.post(`${ORDERS_URL}/orders`, {
      customer: `http://user/customers/${customerId}`,
      address: `http://user/customers/${customerId}/addresses`,
      card: `http://user/customers/${customerId}/cards`,
      items: `http://carts/carts/${customerId}/items`
    }, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000
    });

    const transactionId = orderResp.data && (orderResp.data.id || orderResp.data.orderId)
      ? (orderResp.data.id || orderResp.data.orderId)
      : `ORD-${Date.now()}`;

    // Clear cart after successful order
    try {
      await axios.delete(`${CARTS_URL}/carts/${customerId}`, { timeout: 5000 });
    } catch (e) {
      console.error('Failed to clear cart:', e.message);
    }

    return renderWithLayout(res, 'order-confirmation', {
      page: 'orders',
      transactionId,
      amount: totalAmount
    });
  } catch (err) {
    console.error('Failed to place order:', err.message, err.response?.status, err.response?.data);
    // weaveworks orders returns 406 when payment is declined.
    if (err.response && err.response.status === 406) {
      const detail = (err.response.data && (err.response.data.message || err.response.data.error))
        || 'Payment was not authorised by the Hive Treasury.';
      return res.redirect('/cart?error=payment_denied&detail=' + encodeURIComponent(detail));
    }
    const detail = err.response?.data?.message || err.message || 'Failed to place order. Please try again.';
    return res.redirect('/cart?error=order_failed&detail=' + encodeURIComponent(detail));
  }
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`eBee Shop frontend listening on port ${PORT}`);
  console.log(`  Catalogue:     ${CATALOGUE_URL}`);
  console.log(`  User:          ${USER_URL}`);
  console.log(`  Carts:         ${CARTS_URL}`);
  console.log(`  Orders:        ${ORDERS_URL}`);
  console.log(`  Region:        ${REGION}`);
});

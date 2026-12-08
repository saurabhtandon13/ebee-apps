const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const PORT = parseInt(process.env.PORT || '8080', 10);
const GCP_PAYMENT_URL = process.env.GCP_PAYMENT_URL || 'https://ebee-shop-payment-hive.labs-funcs.isovalent.tech';
const REQUEST_TIMEOUT_MS = parseInt(process.env.REQUEST_TIMEOUT_MS || '10000', 10);
// SESSION_ID identifies which Hive this proxy represents. It is forwarded to
// the GCP payment authority as the X-Session header on every authorisation.
const SESSION_ID = process.env.SESSION_ID || '';

// ─── Health (weaveworks-compatible) ───────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({
    health: [
      { service: 'payment', status: 'OK', time: new Date().toISOString() }
    ]
  });
});

// ─── Weaveworks-compatible payment authorisation ──────────────────────────────
// POST /paymentAuth
// Request body: { address, card, customer, amount }
// Response:     { authorised: boolean, message: string }
//
// Called by the weaveworks `orders` service via its hard-coded `http://payment`
// URL during order placement. We forward the amount to the GCP payment
// authority with our SESSION_ID; the GCP side performs the real authorisation
// based on the session's policy (and source IP for the egress-gateway demo).

app.post('/paymentAuth', async (req, res) => {
  if (!SESSION_ID) {
    console.error('[paymentAuth] No SESSION_ID configured on this Hive Treasury');
    return res.status(200).json({
      authorised: false,
      message: '🐝 Hive Treasury misconfigured: no SESSION_ID set.'
    });
  }

  const amount = req.body && req.body.amount;
  console.log(`[paymentAuth] session="${SESSION_ID}" amount=${amount} -> ${GCP_PAYMENT_URL}`);

  try {
    const upstream = await axios.post(
      `${GCP_PAYMENT_URL}/api/payment/authorize`,
      {
        amount,
        orderId: `WW-${Date.now()}`,
        currency: 'honey'
        // Card details intentionally NOT forwarded.
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Session': SESSION_ID
        },
        timeout: REQUEST_TIMEOUT_MS,
        validateStatus: () => true
      }
    );

    const authorised = upstream.status === 200 && upstream.data && upstream.data.authorized === true;
    const message = (upstream.data && upstream.data.message)
      || (authorised ? 'Payment authorised' : 'Payment declined');
    console.log(`[paymentAuth] upstream=${upstream.status} authorised=${authorised}`);
    return res.status(200).json({ authorised, message });
  } catch (err) {
    console.error(`[paymentAuth] Upstream error: ${err.message}`);
    return res.status(200).json({
      authorised: false,
      message: `🚫 Hive Treasury upstream unavailable: ${err.message}`
    });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`🐝 Hive Treasury (payment) listening on port ${PORT}`);
  console.log(`   Upstream payment authority: ${GCP_PAYMENT_URL}`);
  console.log(`   Session ID: ${SESSION_ID || '(unset — /paymentAuth will fail)'}`);
});

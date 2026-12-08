const express = require('express');

const app = express();
const PORT = process.env.PORT || 8080;

// Allow cross-origin requests from the frontend
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const deals = [
  {
    name: 'Hive Festival 2025',
    discount: '🎵 Live Music',
    description: 'Annual bee concert in the meadow — jazz, pollen-step & waggle-dance beats.',
    image: '/deals/static/royal-jelly.svg',
  },
  {
    name: 'Sunny Nectar Getaway',
    discount: '🌴 Vacation',
    description: 'All-inclusive trip to the lavender fields of Provence. Fly & forage!',
    image: '/deals/static/honeycomb-kit.svg',
  },
  {
    name: 'Royal Jelly Elixir',
    discount: '20% off',
    description: 'Premium royal jelly harvested from our finest hives.',
    image: '/deals/static/beeswax-candle.svg',
  },
  {
    name: 'Waggle Dance Workshop',
    discount: '🎉 Event',
    description: 'Learn the moves that make the hive groove — beginner friendly.',
    image: '/deals/static/propolis-spray.svg',
  },
  {
    name: 'Beeswax Candle Night',
    discount: 'Free Entry',
    description: 'Candlelit open mic night at the Hexagonal Lounge. Bring your wings.',
    image: '/deals/static/beeswax-candle.svg',
  },
];

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'buzz-promotions' });
});

// JSON API
app.get('/deals/api', (req, res) => {
  res.json(deals);
});

// Static assets
app.use('/deals/static', express.static('public'));

// HTML page
app.get('/deals', (req, res) => {
  const dealCards = deals
    .map(
      (d) => `
      <div class="deal-card">
        <div class="deal-icon">${getDealEmoji(d.name)}</div>
        <h3>${d.name}</h3>
        <span class="deal-badge">${d.discount}</span>
        <p>${d.description}</p>
      </div>`
    )
    .join('');

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Buzz Deals of the Day — eBee Shop</title>
  <style>
    :root {
      --honey: #f5a623;
      --honey-dark: #d4881a;
      --comb: #fff3cd;
      --dark: #2d2006;
      --bg: #fffdf7;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--dark);
      min-height: 100vh;
    }
    header {
      background: linear-gradient(135deg, var(--honey), var(--honey-dark));
      color: white;
      padding: 2rem;
      text-align: center;
    }
    header h1 { font-size: 2rem; margin-bottom: 0.25rem; }
    header p { opacity: 0.9; font-size: 1.1rem; }
    .deals-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 1.5rem;
      padding: 2rem;
      max-width: 1100px;
      margin: 0 auto;
    }
    .deal-card {
      background: white;
      border: 2px solid var(--comb);
      border-radius: 12px;
      padding: 1.5rem;
      text-align: center;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .deal-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 8px 24px rgba(245, 166, 35, 0.15);
    }
    .deal-icon { font-size: 3rem; margin-bottom: 0.75rem; }
    .deal-card h3 { margin-bottom: 0.5rem; color: var(--dark); }
    .deal-badge {
      display: inline-block;
      background: var(--honey);
      color: white;
      padding: 0.25rem 0.75rem;
      border-radius: 20px;
      font-weight: 600;
      font-size: 0.85rem;
      margin-bottom: 0.75rem;
    }
    .deal-card p { color: #666; font-size: 0.9rem; line-height: 1.4; }
    footer {
      text-align: center;
      padding: 2rem;
      color: #999;
      font-size: 0.85rem;
    }
  </style>
</head>
<body>
  <header>
    <h1>🐝 Buzz Deals of the Day</h1>
    <p>Sweet promotions from the eBee Shop marketing hive</p>
  </header>
  <main class="deals-grid">
    ${dealCards}
  </main>
  <footer>
    buzz-promotions &middot; eBee Shop Marketing &middot; namespace: marketing
  </footer>
</body>
</html>`);
});

function getDealEmoji(name) {
  if (name.includes('Jelly')) return '🍯';
  if (name.includes('Honeycomb')) return '🧱';
  if (name.includes('Candle')) return '🕯️';
  if (name.includes('Propolis')) return '🛡️';
  return '🐝';
}

app.listen(PORT, () => {
  console.log(`buzz-promotions listening on port ${PORT}`);
});

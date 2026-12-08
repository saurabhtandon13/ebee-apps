const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 8080;

// Allowed source IPs (comma-separated). If empty, no IP check.
const ALLOWED_IPS = (process.env.ALLOWED_IPS || '').split(',').map(ip => ip.trim()).filter(Boolean);

// Product catalogue data
const cataloguePath = path.join(__dirname, 'data', 'catalogue.json');
const imagesDir = path.join(__dirname, 'data', 'images');

// IP validation middleware
function validateSourceIP(req, res, next) {
  if (ALLOWED_IPS.length === 0) {
    return next(); // No restriction configured
  }

  // Check X-Forwarded-For (Cloud Run sets this), then fall back to remote address
  const forwarded = req.headers['x-forwarded-for'];
  const sourceIP = forwarded ? forwarded.split(',')[0].trim() : req.connection.remoteAddress;

  if (ALLOWED_IPS.includes(sourceIP)) {
    return next();
  }

  console.log(`Rejected request from ${sourceIP} (allowed: ${ALLOWED_IPS.join(', ')})`);
  res.status(403).json({
    error: 'Forbidden',
    message: `Source IP ${sourceIP} is not in the allowlist. Register your egress gateway IP with the supplier.`,
    your_ip: sourceIP,
    allowed_ips: ALLOWED_IPS,
  });
}

app.use(validateSourceIP);

// Health check (no IP validation)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'catalogue-supplier' });
});

// Serve product catalogue
app.get('/api/catalogue', (req, res) => {
  try {
    const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
    res.json(catalogue);
  } catch (err) {
    console.error('Failed to read catalogue:', err.message);
    res.status(500).json({ error: 'Failed to load catalogue' });
  }
});

// Serve product images
app.get('/api/images/:filename', (req, res) => {
  const filename = path.basename(req.params.filename); // Prevent path traversal
  const imagePath = path.join(imagesDir, filename);

  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({ error: 'Image not found', filename });
  }

  res.sendFile(imagePath);
});

// List available images
app.get('/api/images', (req, res) => {
  try {
    const files = fs.readdirSync(imagesDir).filter(f => f.endsWith('.png'));
    res.json({ images: files });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list images' });
  }
});

app.listen(PORT, () => {
  console.log(`Catalogue supplier listening on port ${PORT}`);
  console.log(`IP allowlist: ${ALLOWED_IPS.length > 0 ? ALLOWED_IPS.join(', ') : 'DISABLED (all IPs allowed)'}`);
});

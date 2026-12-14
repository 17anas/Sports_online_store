const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Prices live on the server only, so customers can't change them in the browser.
const PRODUCTS = [
  { id: 1, name: 'Sprint Pro running shoes', cat: 'Running', price: 899, icon: '👟', hue: 222 },
  { id: 2, name: 'Atlas football boots', cat: 'Football', price: 749, icon: '⚽', hue: 140 },
  { id: 3, name: 'Court Elite basketball', cat: 'Basketball', price: 329, icon: '🏀', hue: 24 },
  { id: 4, name: 'Dry-fit training tee', cat: 'Clothing', price: 199, icon: '👕', hue: 200 },
  { id: 5, name: 'Flex training shorts', cat: 'Clothing', price: 179, icon: '🩳', hue: 280 },
  { id: 6, name: 'Rif trail jacket', cat: 'Running', price: 549, icon: '🧥', hue: 8 },
  { id: 7, name: 'Pro tennis racket', cat: 'Tennis', price: 1190, icon: '🎾', hue: 90 },
  { id: 8, name: 'Gym duffel bag', cat: 'Accessories', price: 259, icon: '🎒', hue: 330 }
];

// Moroccan cities we deliver to (extend as needed).
const CITIES = ['Casablanca', 'Rabat', 'Marrakech', 'Fes', 'Tangier', 'Agadir', 'Meknes', 'Oujda',
  'Kenitra', 'Tetouan', 'Safi', 'El Jadida', 'Nador', 'Beni Mellal', 'Khouribga', 'Laayoune'];

const FREE_SHIPPING_FROM = 500, SHIPPING = 35;
const ORDERS_FILE = path.join(__dirname, 'orders.json');

app.get('/api/products', (req, res) => res.json({ products: PRODUCTS, cities: CITIES, freeFrom: FREE_SHIPPING_FROM, shipping: SHIPPING }));

app.post('/api/orders', (req, res) => {
  const { name, phone, city, address, payment, items } = req.body || {};
  const clean = s => String(s || '').trim().slice(0, 200);

  if (clean(name).length < 3) return res.status(400).json({ error: 'Enter your full name.' });
  if (!/^(\+212|0)[5-7]\d{8}$/.test(clean(phone).replace(/[\s.-]/g, '')))
    return res.status(400).json({ error: 'Enter a valid Moroccan phone number (e.g. 0612345678).' });
  if (!CITIES.includes(city)) return res.status(400).json({ error: 'We only deliver within Morocco. Pick a city from the list.' });
  if (clean(address).length < 8) return res.status(400).json({ error: 'Enter your full delivery address.' });
  if (!['cod', 'card'].includes(payment)) return res.status(400).json({ error: 'Choose a payment method.' });
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Your cart is empty.' });

  let subtotal = 0;
  const lines = [];
  for (const it of items) {
    const p = PRODUCTS.find(x => x.id === Number(it.id));
    const qty = Math.min(Math.max(parseInt(it.qty, 10) || 0, 1), 10);
    if (!p) return res.status(400).json({ error: 'Unknown product in cart.' });
    subtotal += p.price * qty;
    lines.push({ id: p.id, name: p.name, qty, price: p.price, size: clean(it.size) });
  }
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING;
  const order = {
    id: 'AS-' + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    customer: { name: clean(name), phone: clean(phone), city, address: clean(address) },
    lines, subtotal, shipping, total: subtotal + shipping, currency: 'MAD',
    payment, status: payment === 'cod' ? 'to_confirm' : 'awaiting_payment'
  };

  if (payment === 'card') {
    // Card payments need a Moroccan acquirer (CMI or Payzone). Add the credentials from
    // your bank/Payzone contract to the environment, then create the payment session below.
    if (!process.env.GATEWAY_STORE_KEY)
      return res.status(503).json({ error: 'Card payment is not active yet. Please choose cash on delivery.' });
    // TODO: build the gateway request with order.id and order.total, then
    // return res.json({ ok: true, orderId: order.id, redirect: <gateway payment page URL> });
  }

  const all = fs.existsSync(ORDERS_FILE) ? JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')) : [];
  all.push(order);
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(all, null, 2));
  res.json({ ok: true, orderId: order.id, total: order.total });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Atlas Sport running on http://localhost:${PORT}`));

const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MATERIALS_FILE = path.join(DATA_DIR, 'materials.json');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]');
  if (!fs.existsSync(MATERIALS_FILE)) fs.writeFileSync(MATERIALS_FILE, '[]');
}

async function readJson(file) {
  const txt = await fs.promises.readFile(file, 'utf8');
  try { return JSON.parse(txt || '[]'); } catch (e) { return []; }
}

async function writeJson(file, data) {
  await fs.promises.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

ensureDataFiles();

// Register
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'Campos obrigatórios' });
  const users = await readJson(USERS_FILE);
  if (users.find(u => u.email === email)) return res.status(400).json({ error: 'Email já cadastrado' });
  const user = { id: Date.now(), name, email, password }; // senha em texto plano (demo)
  users.push(user);
  await writeJson(USERS_FILE, users);
  res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
});

// Login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const users = await readJson(USERS_FILE);
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });
  res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
});

// Create material record
app.post('/api/materials', async (req, res) => {
  const { type, quantity, unitPrice, description } = req.body;
  if (!type || !quantity) return res.status(400).json({ error: 'type e quantity são obrigatórios' });
  const allowed = ['plastico','ferro','papelao'];
  if (!allowed.includes(type)) return res.status(400).json({ error: 'type inválido' });
  const materials = await readJson(MATERIALS_FILE);
  const item = { id: Date.now(), type, quantity: Number(quantity), unitPrice: Number(unitPrice) || 0, description: description || '', createdAt: new Date().toISOString() };
  materials.push(item);
  await writeJson(MATERIALS_FILE, materials);
  res.json({ ok: true, item });
});

// Get all materials
app.get('/api/materials', async (req, res) => {
  const materials = await readJson(MATERIALS_FILE);
  res.json(materials);
});

// Stock report (aggregation)
app.get('/api/stock-report', async (req, res) => {
  const materials = await readJson(MATERIALS_FILE);
  const agg = materials.reduce((acc, cur) => {
    acc[cur.type] = acc[cur.type] || { quantity: 0, value: 0 };
    acc[cur.type].quantity += Number(cur.quantity);
    acc[cur.type].value += (Number(cur.quantity) * (Number(cur.unitPrice) || 0));
    return acc;
  }, {});
  res.json({ report: agg, totalItems: materials.length });
});

// Quote endpoint: receive array of {type, quantity} and compute estimated value using latest unitPrice per type
app.post('/api/quote', async (req, res) => {
  const items = req.body.items || [];
  const materials = await readJson(MATERIALS_FILE);
  // compute average unit price per type
  const priceMap = {};
  const counts = {};
  for (const m of materials) {
    priceMap[m.type] = (priceMap[m.type] || 0) + (Number(m.unitPrice) || 0);
    counts[m.type] = (counts[m.type] || 0) + 1;
  }
  Object.keys(priceMap).forEach(t => priceMap[t] = counts[t] ? priceMap[t] / counts[t] : 0);

  let total = 0;
  const breakdown = [];
  for (const it of items) {
    const qty = Number(it.quantity) || 0;
    const unit = priceMap[it.type] || 0;
    const subtotal = qty * unit;
    breakdown.push({ type: it.type, quantity: qty, unitPrice: unit, subtotal });
    total += subtotal;
  }
  res.json({ total, breakdown });
});

// simple delete (by id)
app.delete('/api/materials/:id', async (req, res) => {
  const id = Number(req.params.id);
  let materials = await readJson(MATERIALS_FILE);
  const before = materials.length;
  materials = materials.filter(m => m.id !== id);
  await writeJson(MATERIALS_FILE, materials);
  res.json({ ok: true, deleted: before - materials.length });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server running on http://localhost:' + PORT));

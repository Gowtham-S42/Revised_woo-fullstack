import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';
import { parseRules, buildPredicate } from './parser.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 4002;
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:4001';

app.post('/segments/evaluate', async (req, res) => {
  try {
    const { rulesText } = req.body || {};
    if (!rulesText || typeof rulesText !== 'string') {
      return res.status(400).json({ error: 'rulesText is required (string)' });
    }

    const rules = parseRules(rulesText);

    const { data: products } = await axios.get(`${PRODUCT_SERVICE_URL}/products`, { timeout: 20000 });

    const predicate = buildPredicate(rules);
    const results = products.filter(predicate);

    res.json({
      rules: rules.map(r => ({ field: r.field, op: r.op, value: r.value })),
      count: results.length,
      results
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`segment-service running on port ${PORT}`);
});

// Supported fields and their types
const FIELD_TYPES = {
  id: 'number',
  title: 'string',
  price: 'number',
  stock_status: 'string',
  stock_quantity: 'number',
  category: 'string',
  tags: 'tags', // special contains semantics
  on_sale: 'boolean',
  created_at: 'string'
};

const OPS = ['!=', '>=', '<=', '>', '<', '='];

export function parseRules(text) {
  if (typeof text !== 'string') throw new Error('rulesText must be a string');
  const lines = text
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0);

  const rules = lines.map((line, idx) => {
    const op = OPS.find(o => line.includes(` ${o} `));
    if (!op) {
      throw new Error(`Line ${idx + 1}: missing or invalid operator. Supported: ${OPS.join(' ')}`);
    }
    const [left, right] = line.split(op).map(s => s.trim());
    const field = left;
    if (!FIELD_TYPES[field]) {
      throw new Error(`Line ${idx + 1}: unknown field "${field}". Allowed: ${Object.keys(FIELD_TYPES).join(', ')}`);
    }

    let valueRaw = right.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').trim();

    const type = FIELD_TYPES[field];
    let value;
    if (type === 'number') {
      value = Number(valueRaw);
      if (Number.isNaN(value)) {
        throw new Error(`Line ${idx + 1}: value for ${field} must be a number`);
      }
    } else if (type === 'boolean') {
      const low = valueRaw.toLowerCase();
      if (['true', '1'].includes(low)) value = true;
      else if (['false', '0'].includes(low)) value = false;
      else throw new Error(`Line ${idx + 1}: value for ${field} must be boolean (true/false)`);
    } else {
      value = valueRaw;
    }

    return { field, op, value, type };
  });

  return rules;
}

function cmpString(a, b) {
  return String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
}

function toNum(v) {
  if (typeof v === 'number') return v;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export function buildPredicate(rules) {
  return function (product) {
    return rules.every(rule => {
      const { field, op, value, type } = rule;
      let actual = product[field];

      if (field === 'tags') {
        const tags = Array.isArray(product.tags) ? product.tags : [];
        const contains = tags.map(t => String(t).toLowerCase()).includes(String(value).toLowerCase());
        return op === '=' ? contains : !contains;
      }

      if (type === 'number') {
        const a = toNum(field === 'price' ? parseFloat(actual) : actual);
        const b = value;
        if (a === null) return false;
        if (op === '=') return a === b;
        if (op === '!=') return a !== b;
        if (op === '>') return a > b;
        if (op === '>=') return a >= b;
        if (op === '<') return a < b;
        if (op === '<=') return a <= b;
        return false;
      }

      if (type === 'boolean') {
        const a = !!actual;
        return op === '=' ? a === value : a !== value;
      }

      // string
      if (op === '=') return cmpString(actual, value);
      if (op === '!=') return !cmpString(actual, value);
      // For strings, other operators not supported
      return false;
    });
  };
}

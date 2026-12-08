import fs from 'fs';
import path from 'path';

const dir = path.resolve('src/translations');
const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));

function flatten(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flatten(v, key));
    else out.push(key);
  }
  return out;
}

const base = flatten(en);
let ok = true;
for (const lang of ['te', 'kn', 'hi', 'ta', 'ur', 'ml']) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8'));
  const keys = flatten(data);
  const missing = base.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !base.includes(k));
  if (missing.length) {
    ok = false;
    console.log(lang, { missing: missing.length, extra: extra.length });
    if (missing[0]) console.log(' missing sample', missing.slice(0, 5));
    if (extra[0]) console.log(' extra sample', extra.slice(0, 5));
  } else {
    console.log(`${lang}: OK (${keys.length} keys)${extra.length ? ` (${extra.length} extra)` : ''}`);
  }
}
process.exit(ok ? 0 : 1);

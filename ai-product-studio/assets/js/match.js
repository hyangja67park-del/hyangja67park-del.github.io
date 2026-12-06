/* Compare extracted cards against the store's 상품 DB rows */

const TOKEN_RE = /[A-Z]{1,4}-?\d{2,4}(?:-[0-9A-Z]{1,4})?/gi;

export function modelTokens(text) {
  const raw = String(text || '').toUpperCase();
  const out = new Set();
  const matches = raw.match(TOKEN_RE) || [];
  for (const m of matches) {
    const key = m.replace(/[-\s]/g, '');
    if (key.length >= 4) out.add(key);
  }
  return Array.from(out);
}

export function nameKey(text) {
  return String(text || '')
    .toUpperCase()
    .replace(/[\s\-_·.,/()[\]{}'"”“]/g, '')
    .replace(/(펜던트|팬던트|p\/d|pd|시리즈)/g, '');
}

export function dice(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const g = a.slice(i, i + 2);
    grams.set(g, (grams.get(g) || 0) + 1);
  }
  let hit = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const g = b.slice(i, i + 2);
    const n = grams.get(g) || 0;
    if (n > 0) {
      hit++;
      grams.set(g, n - 1);
    }
  }
  return (2 * hit) / (a.length - 1 + b.length - 1);
}

function rowIndexText(row) {
  return [row.model, row.name, row.no, row.spec].filter(Boolean).join(' ');
}

export function findMatches(card, rows) {
  const cardTokens = modelTokens(card.model || '');
  const cardName = nameKey(card.name || '');
  const matches = [];

  for (const row of rows) {
    if (!row || !row.no) continue;
    const rowTokens = modelTokens(rowIndexText(row));
    const rowModelTokens = modelTokens(row.model || '');
    const rowNameTokens = modelTokens(row.name || '');
    let level = 0;
    let score = 0;

    if (cardTokens.length) {
      const exact = cardTokens.some((t) => rowTokens.includes(t));
      const inModel = cardTokens.some((t) => rowModelTokens.includes(t));
      if (exact && inModel) {
        level = 3;
        score = 1;
      } else if (exact) {
        level = 3;
        score = 0.96;
      } else {
        const partial = cardTokens.some((t) =>
          rowTokens.some((rt) => (t.length >= 5 && rt.includes(t)) || (rt.length >= 5 && t.includes(rt)))
        );
        if (partial) {
          level = 2;
          score = 0.7;
        }
      }
    }

    if (level < 3 && cardName.length >= 3) {
      const rn = nameKey(row.name || '');
      const sim = dice(cardName, rn);
      if (sim >= 0.72) {
        level = Math.max(level, 2);
        score = Math.max(score, 0.55 + sim * 0.4);
      } else if (sim >= 0.55) {
        level = Math.max(level, 1);
        score = Math.max(score, sim);
      }
      const modelInName = rowNameTokens.some((t) => cardTokens.includes(t));
      if (modelInName && level < 3) {
        level = 3;
        score = Math.max(score, 0.9);
      }
    }

    if (level > 0) {
      matches.push({ row, level, score });
    }
  }

  matches.sort((a, b) => b.level - a.level || b.score - a.score);
  const top = matches.slice(0, 3);
  const kind = !top.length ? 'new' : top[0].level >= 3 ? 'existing' : 'duplicate';
  return { kind, matches: top, best: top[0] || null };
}

export function kindLabel(kind) {
  if (kind === 'existing') return '기존 상품';
  if (kind === 'duplicate') return '중복 후보';
  return '신규 상품';
}

export function nextProductNumber(rows) {
  let max = 0;
  for (const row of rows || []) {
    const m = String(row.no || '').match(/SB-(\d+)/i);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return 'SB-' + String(max + 1).padStart(3, '0');
}

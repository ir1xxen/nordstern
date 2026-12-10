/** Answers typed into search: sums like "45*12" and conversions like "5 km to mi". */

/** each group is measured against its first unit */
const GROUPS: Record<string, number>[] = [
  { m: 1, mm: 0.001, cm: 0.01, km: 1000, in: 0.0254, inch: 0.0254, inches: 0.0254, ft: 0.3048, feet: 0.3048, yd: 0.9144, mi: 1609.344, mile: 1609.344, miles: 1609.344 },
  { g: 1, mg: 0.001, kg: 1000, t: 1e6, oz: 28.349523125, lb: 453.59237, lbs: 453.59237, st: 6350.29318 },
  { l: 1, ml: 0.001, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, cups: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 },
  // sizes the way windows counts them
  { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 },
  // internet speeds count in thousands, and a byte is 8 bits
  { mbps: 1, kbps: 0.001, gbps: 1000, "mb/s": 8.388608 },
  { kmh: 1, "km/h": 1, mph: 1.609344, "m/s": 3.6, knots: 1.852 },
  { s: 1, sec: 1, min: 60, h: 3600, hours: 3600, day: 86400, days: 86400, week: 604800, weeks: 604800 },
];

const TEMPS: Record<string, [to: (c: number) => number, from: (x: number) => number]> = {
  c: [(c) => c, (c) => c],
  f: [(c) => (c * 9) / 5 + 32, (f) => ((f - 32) * 5) / 9],
  k: [(c) => c + 273.15, (k) => k - 273.15],
};

const has = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);

const tidy = (n: number) => {
  if (!Number.isFinite(n)) return null;
  const rounded = Math.abs(n) >= 1 ? Math.round(n * 10000) / 10000 : Number(n.toPrecision(4));
  return String(rounded);
};

function units(q: string): string | null {
  const m = q.match(/^(-?\d+(?:\.\d+)?)\s*°?([a-z/]+)\s+(?:to|in|as)\s+°?([a-z/]+)$/);
  if (!m) return null;
  const [, number, from, to] = m;
  const n = Number(number);
  if (from in TEMPS && to in TEMPS) {
    const v = tidy(TEMPS[to][0](TEMPS[from][1](n)));
    return v && `${v} °${to.toUpperCase()}`;
  }
  const group = GROUPS.find((g) => has(g, from) && has(g, to));
  const v = group && tidy((n * group[from]) / group[to]);
  return v ? `${v} ${to}` : null;
}

/** read by hand so nothing typed is ever run as code */
function sum(q: string): string | null {
  if (!/^[\d\s.+\-*/^()x]+$/.test(q) || !/[\d)]\s*[+\-*/^x]/.test(q)) return null;
  const tokens = q.match(/\d+(?:\.\d+)?|[+\-*/^()x]|\S/g) ?? [];
  let i = 0;
  const value = (): number => {
    const t = tokens[i++];
    if (t === "-") return -power();
    if (t === "(") {
      const v = add();
      if (tokens[i++] !== ")") throw 0;
      return v;
    }
    if (!t || !/^\d/.test(t)) throw 0;
    return Number(t);
  };
  const power = (): number => {
    const v = value();
    return tokens[i] === "^" ? (i++, v ** power()) : v;
  };
  const times = (): number => {
    let v = power();
    while (["*", "x", "/"].includes(tokens[i])) v = tokens[i++] === "/" ? v / power() : v * power();
    return v;
  };
  const add = (): number => {
    let v = times();
    while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + times() : v - times();
    return v;
  };
  try {
    const v = add();
    return i === tokens.length ? tidy(v) : null;
  } catch {
    return null;
  }
}

export function answer(query: string): string | null {
  const q = query.trim().toLowerCase().replace(/,/g, ".");
  return units(q) ?? sum(q);
}

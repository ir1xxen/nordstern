import { ITEMS, type Item, type Layout, type Size, type Small } from "../lib/small";

const LAYOUTS: Layout[] = ["grid", "column", "bar"];
const SIZES: Size[] = ["small", "medium", "large"];
const COLORS = { text: "plain", accent: "your color", custom: "pick one" } as const;

function Radios<T extends string>({ name, options, value, pick }: { name: string; options: [T, string][]; value: T; pick: (v: T) => void }) {
  return (
    <div className="toolbar" role="radiogroup" aria-label={name}>
      <span className="muted">{name}</span>
      {options.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name={`small-${name}`} checked={value === id} onChange={() => pick(id)} />
          {label}
        </label>
      ))}
    </div>
  );
}

export default function SmallSettings({ small, setSmall, open }: { small: Small; setSmall: (s: Small) => void; open: () => void }) {
  const set = (change: Partial<Small>) => setSmall({ ...small, ...change });
  // shown items first, in their order, then the rest
  const all = [...small.items, ...(Object.keys(ITEMS) as Item[]).filter((i) => !small.items.includes(i))];

  const move = (item: Item, by: number) => {
    const items = [...small.items];
    const from = items.indexOf(item);
    items.splice(from, 1);
    items.splice(from + by, 0, item);
    set({ items });
  };

  return (
    <section className="card">
      <h2>small view</h2>
      <div>
        {all.map((item) => {
          const at = small.items.indexOf(item);
          return (
            <div className="pick" key={item}>
              <label>
                <input
                  type="checkbox"
                  checked={at >= 0}
                  disabled={at >= 0 && small.items.length === 1}
                  onChange={(e) => set({ items: e.target.checked ? [...small.items, item] : small.items.filter((i) => i !== item) })}
                />
                {ITEMS[item]}
              </label>
              <button className="quiet" disabled={at <= 0} onClick={() => move(item, -1)} aria-label={`move ${ITEMS[item]} up`}>
                ↑
              </button>
              <button className="quiet" disabled={at < 0 || at === small.items.length - 1} onClick={() => move(item, 1)} aria-label={`move ${ITEMS[item]} down`}>
                ↓
              </button>
            </div>
          );
        })}
      </div>
      <Radios name="layout" options={LAYOUTS.map((l) => [l, l])} value={small.layout} pick={(layout) => set({ layout })} />
      <Radios name="size" options={SIZES.map((s) => [s, s])} value={small.size} pick={(size) => set({ size })} />
      <Radios name="numbers" options={Object.entries(COLORS) as [Small["color"], string][]} value={small.color} pick={(color) => set({ color })} />
      {small.color === "custom" && <input type="color" aria-label="number color" value={small.custom} onChange={(e) => set({ custom: e.target.value })} />}
      <label>
        background
        <input type="range" min={10} max={100} step={5} value={small.solid} onChange={(e) => set({ solid: Number(e.target.value) })} />
        <span className="muted">{small.solid}% solid</span>
      </label>
      <div className="toolbar">
        <button onClick={open}>open small view</button>
        <span className="muted">drag it where you like, it remembers the spot</span>
      </div>
    </section>
  );
}

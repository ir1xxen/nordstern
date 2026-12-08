import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

export interface CardItem {
  id: string;
  body: ReactNode;
}

const KEY = "nova.cards";

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const motion = () => document.documentElement.dataset.effects !== "off" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const slide = (el: HTMLElement, x: number, y: number) => {
  if (motion() && (x || y)) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
};

/**
 * Cards you can drag into any order (or move with the arrow keys). Positions are measured with
 * offsetLeft/Top, which ignore transforms, so running animations never confuse the drop target.
 */
export default function SortableCards({ items }: { items: CardItem[] }) {
  const [order, setOrder] = useState(load);
  const [dragging, setDragging] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const before = useRef(new Map<string, [number, number]>());
  const drag = useRef({ id: "", grabX: 0, grabY: 0, x: 0, y: 0, over: "" });

  const place = (id: string) => {
    const at = order.indexOf(id);
    return at < 0 ? order.length : at;
  };
  const sorted = [...items].sort((a, b) => place(a.id) - place(b.id));
  const ids = sorted.map((c) => c.id);

  /** pointer position inside the grid, in the same units as offsetLeft (the app may be zoomed) */
  const local = (e: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    const zoom = rect.width / box.current!.offsetWidth || 1;
    return [(e.clientX - rect.left) / zoom, (e.clientY - rect.top) / zoom];
  };

  const follow = () => {
    const { id, x, y, grabX, grabY } = drag.current;
    const el = cards.current.get(id);
    if (el) el.style.transform = `translate(${x - grabX - el.offsetLeft}px, ${y - grabY - el.offsetTop}px) scale(1.03)`;
  };

  const moveTo = (id: string, index: number) => {
    const next = ids.filter((i) => i !== id);
    next.splice(index, 0, id);
    before.current = new Map([...cards.current].map(([k, el]) => [k, [el.offsetLeft, el.offsetTop]]));
    setOrder(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  // after a reorder, glide the other cards from where they were
  useLayoutEffect(() => {
    for (const [id, [left, top]] of before.current) {
      const el = cards.current.get(id);
      if (el && id !== drag.current.id) slide(el, left - el.offsetLeft, top - el.offsetTop);
    }
    before.current.clear();
    follow();
  }, [order]);

  const start = (id: string) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const [x, y] = local(e);
    drag.current = { id, grabX: x - el.offsetLeft, grabY: y - el.offsetTop, x, y, over: "" };
    setDragging(id);
  };

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d.id) return;
    [d.x, d.y] = local(e);
    follow();
    const over = ids.find((id) => {
      const el = cards.current.get(id)!;
      return id !== d.id && d.x >= el.offsetLeft && d.x < el.offsetLeft + el.offsetWidth && d.y >= el.offsetTop && d.y < el.offsetTop + el.offsetHeight;
    });
    // one swap per card entered, so uneven rows can't make two cards flicker back and forth
    if (over && over !== d.over) moveTo(d.id, ids.indexOf(over));
    d.over = over ?? "";
  };

  const drop = () => {
    const el = cards.current.get(drag.current.id);
    drag.current.id = "";
    setDragging(null);
    if (!el) return;
    const [x = 0, y = 0] = el.style.transform.match(/-?[\d.]+(?=px)/g)?.map(Number) ?? [];
    el.style.transform = "";
    slide(el, x, y);
  };

  const keys = (id: string) => (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
    const to = ids.indexOf(id) + by;
    if (!by || to < 0 || to >= ids.length) return;
    e.preventDefault();
    moveTo(id, to);
  };

  return (
    <div className="cards sortable" ref={box}>
      {sorted.map((c) => (
        <section
          key={c.id}
          className={`card${dragging === c.id ? " dragging" : ""}`}
          tabIndex={0}
          title="drag to move"
          ref={(el) => {
            if (el) cards.current.set(c.id, el);
            else cards.current.delete(c.id);
          }}
          onPointerDown={start(c.id)}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
          onKeyDown={keys(c.id)}
        >
          {c.body}
        </section>
      ))}
    </div>
  );
}

import { useEffect, useState } from "react";
import { call } from "../../lib/api";
import { bytes } from "../../lib/format";
import { saveFile, saveInto, toBlob } from "../../lib/save";

const FORMATS = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;
type Format = keyof typeof FORMATS;
const WIDTHS = [0, 1920, 1280, 800, 400];

interface Made {
  name: string;
  before: number;
  file: Blob | null;
  width: number;
  height: number;
}

async function convert(source: File, format: Format, quality: number, maxWidth: number): Promise<Made> {
  const name = `${source.name.replace(/\.[^.]*$/, "")}.${format}`;
  try {
    const image = await createImageBitmap(source);
    const scale = maxWidth && image.width > maxWidth ? maxWidth / image.width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const draw = canvas.getContext("2d")!;
    // jpg has no see-through, which would otherwise turn black
    if (format === "jpg") {
      draw.fillStyle = "#fff";
      draw.fillRect(0, 0, canvas.width, canvas.height);
    }
    draw.imageSmoothingQuality = "high";
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return { name, before: source.size, file: await toBlob(canvas, FORMATS[format], quality / 100), width: canvas.width, height: canvas.height };
  } catch {
    return { name: source.name, before: source.size, file: null, width: 0, height: 0 };
  }
}

export default function Images() {
  const [sources, setSources] = useState<File[]>([]);
  const [format, setFormat] = useState<Format>("png");
  const [quality, setQuality] = useState(85);
  const [width, setWidth] = useState(0);
  const [made, setMade] = useState<Made[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [over, setOver] = useState(false);

  useEffect(() => {
    let stale = false;
    setBusy(sources.length > 0);
    setNote("");
    (async () => {
      const out: Made[] = [];
      // one at a time, big photos use a lot of memory
      for (const s of sources) {
        out.push(await convert(s, format, quality, width));
        if (stale) return;
      }
      setMade(out);
      setBusy(false);
    })();
    return () => {
      stale = true;
    };
  }, [sources, format, quality, width]);

  const add = (list: FileList | null) => list?.length && setSources((s) => [...s, ...list]);
  const run = (action: () => Promise<void>) => action().catch((e) => setNote(String(e)));
  const good = made.filter((m) => m.file);

  const saveAll = () =>
    run(async () => {
      if (!(await call<boolean>("pick_folder"))) return;
      for (const m of good) await saveInto(m.name, m.file!);
      setNote(`saved ${good.length}`);
    });

  return (
    <section className="card">
      <h2>image converter</h2>
      <label
        className="dropzone"
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
      >
        drop pictures here, or click to pick
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <div className="toolbar gap">
        <label>
          save as
          <select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            {Object.keys(FORMATS).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          width
          <select value={width} onChange={(e) => setWidth(Number(e.target.value))}>
            {WIDTHS.map((w) => (
              <option key={w} value={w}>
                {w ? `at most ${w}` : "keep"}
              </option>
            ))}
          </select>
        </label>
        {format !== "png" && (
          <label>
            quality
            <input type="range" min={20} max={100} step={5} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
            {quality}
          </label>
        )}
      </div>
      {busy && <p className="muted">working…</p>}
      {!busy &&
        made.map((m, i) => (
          <div className="toolbar result" key={i}>
            <span>{m.name}</span>
            {m.file ? (
              <>
                <span className="muted">
                  {m.width} x {m.height}, {bytes(m.before)} to {bytes(m.file.size)}
                </span>
                <button onClick={() => run(async () => void ((await saveFile(m.name, m.file!)) && setNote(`saved ${m.name}`)))}>save</button>
              </>
            ) : (
              <span className="muted">could not read this one</span>
            )}
          </div>
        ))}
      {sources.length > 0 && (
        <div className="toolbar gap">
          {good.length > 1 && !busy && <button onClick={saveAll}>save all to a folder</button>}
          <button onClick={() => setSources([])}>clear</button>
          {note && <span className="muted">{note}</span>}
        </div>
      )}
    </section>
  );
}

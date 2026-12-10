import { useEffect, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { saveFile, toBlob } from "../../lib/save";

// the library keeps only one byte per character, which breaks anything accented
qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));

const escape = (s: string) => s.replace(/([\;,:"])/g, "\\$1");

export default function Qr() {
  const [kind, setKind] = useState<"text" | "wifi">("text");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const value = kind === "text" ? text : name ? `WIFI:T:${password ? "WPA" : "nopass"};S:${escape(name)};P:${escape(password)};;` : "";

  useEffect(() => {
    setError("");
    const c = canvas.current;
    if (!c || !value) return;
    try {
      const code = qrcode(0, "M");
      code.addData(value);
      code.make();
      const n = code.getModuleCount();
      const cell = 8;
      const edge = cell * 4;
      c.width = c.height = n * cell + edge * 2;
      const draw = c.getContext("2d")!;
      // black on white whatever the theme, phones read that best
      draw.fillStyle = "#fff";
      draw.fillRect(0, 0, c.width, c.height);
      draw.fillStyle = "#000";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) draw.fillRect(edge + x * cell, edge + y * cell, cell, cell);
    } catch {
      setError("that is too long for a qr code");
    }
  }, [value]);

  const save = async () => {
    try {
      await saveFile("qr.png", await toBlob(canvas.current!, "image/png"));
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <section className="card">
      <h2>qr code</h2>
      <div className="toolbar" role="radiogroup" aria-label="what the code holds">
        {(["text", "wifi"] as const).map((k) => (
          <label key={k}>
            <input type="radio" name="qr" checked={kind === k} onChange={() => setKind(k)} />
            {k === "text" ? "link or text" : "wifi"}
          </label>
        ))}
      </div>
      <div className="toolbar gap">
        {kind === "text" ? (
          <input type="text" aria-label="link or text" placeholder="paste a link or type something" value={text} onChange={(e) => setText(e.target.value)} />
        ) : (
          <>
            <input type="text" aria-label="wifi name" placeholder="wifi name" value={name} onChange={(e) => setName(e.target.value)} />
            <input type="text" aria-label="wifi password" placeholder="wifi password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </>
        )}
      </div>
      <canvas className="qr" ref={canvas} hidden={!value || !!error} />
      {error && <p role="alert">{error}</p>}
      {value && !error && (
        <div className="toolbar">
          <button onClick={save}>save as png</button>
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from "react";
import { call } from "../../lib/api";

const LETTERS = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*-_=+?";

/** from the system's secure random numbers, skipping the uneven top end */
function make(length: number, chars: string): string {
  const limit = 2 ** 32 - (2 ** 32 % chars.length);
  const one = new Uint32Array(1);
  let out = "";
  while (out.length < length) {
    crypto.getRandomValues(one);
    if (one[0] < limit) out += chars[one[0] % chars.length];
  }
  return out;
}

export default function Passwords() {
  const [length, setLength] = useState(16);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);
  const roll = () => {
    setPassword(make(length, LETTERS + DIGITS + (symbols ? SYMBOLS : "")));
    setCopied(false);
  };
  useEffect(roll, [length, symbols]);

  return (
    <section className="card">
      <h2>password generator</h2>
      <p className="secret mono">{password}</p>
      <div className="toolbar">
        <label>
          length
          <input type="range" min={8} max={48} value={length} onChange={(e) => setLength(Number(e.target.value))} />
          {length}
        </label>
        <label>
          <input type="checkbox" checked={symbols} onChange={(e) => setSymbols(e.target.checked)} />
          symbols
        </label>
      </div>
      <div className="toolbar gap">
        <button onClick={() => call("copy_text", { text: password }).then(() => setCopied(true))}>{copied ? "copied" : "copy"}</button>
        <button onClick={roll}>another one</button>
        <span className="muted">never saved or sent anywhere. leaves out look-alikes like l, 1, O and 0</span>
      </div>
    </section>
  );
}

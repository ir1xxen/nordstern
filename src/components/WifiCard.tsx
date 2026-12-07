import { useEffect, useState } from "react";
import { call, type Wifi } from "../lib/api";

export default function WifiCard() {
  const [wifi, setWifi] = useState<Wifi | null | undefined>(undefined);
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    call<Wifi | null>("wifi")
      .then(setWifi)
      .catch(() => setWifi(null));
  }, []);

  const reveal = async () => {
    try {
      setPassword(await call<string>("wifi_password"));
      setError("");
    } catch (e) {
      setError(String(e));
    }
  };

  if (wifi === undefined) return null;
  if (wifi === null) {
    return (
      <section className="card">
        <h2>wifi</h2>
        <p className="muted">not connected to wifi. if you are, windows may need location access turned on to share the details</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>wifi</h2>
      <p className="big">{wifi.name}</p>
      <p className="muted">
        signal {wifi.signal}%{wifi.channel ? `, channel ${wifi.channel}` : ""}, link speed {wifi.mbps} Mbps
      </p>
      <div className="toolbar gap">
        <button onClick={password === null ? reveal : () => setPassword(null)}>{password === null ? "show password" : "hide password"}</button>
        {password !== null && <code className="secret">{password}</code>}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

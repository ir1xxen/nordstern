import { useCallback, useEffect, useState } from "react";
import { call, type StartupItem } from "../lib/api";

export default function Startup() {
  const [items, setItems] = useState<StartupItem[] | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    call<StartupItem[]>("startup_items")
      .then(setItems)
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(refresh, [refresh]);

  const toggle = async (item: StartupItem) => {
    try {
      await call("set_startup_item", { source: item.source, name: item.name, enabled: !item.enabled });
      setError("");
    } catch (e) {
      setError(String(e));
    }
    refresh();
  };

  return (
    <>
      <p className="muted">
        what opens when you sign in. switching something off doesn't uninstall or delete it, and you can switch it back any time. microsoft store apps and
        background services aren't listed
      </p>
      {error && <p role="alert">{error}</p>}
      {items && items.length === 0 && <p>nothing found</p>}
      {items && items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>program</th>
              <th>runs</th>
              <th className="num">at sign in</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={`${i.source}-${i.name}`}>
                <td>{i.name.replace(/\.lnk$/i, "")}</td>
                <td className="muted path">{i.command}</td>
                <td className="num">
                  {i.editable ? (
                    <button
                      className="switch"
                      role="switch"
                      aria-checked={i.enabled}
                      aria-label={`start ${i.name} at sign in`}
                      onClick={() => toggle(i)}
                    />
                  ) : (
                    <span className="muted" title="set for all users. change it in task manager">
                      {i.enabled ? "on" : "off"} (needs admin)
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

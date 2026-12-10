import { useEffect } from "react";

/** Not listed anywhere. Search for "bed" or "sleep". */
export default function Bed({ wake }: { wake: () => void }) {
  useEffect(() => {
    // a moment later, so the enter press that opened it does not close it
    const timer = setTimeout(() => window.addEventListener("keydown", wake));
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", wake);
    };
  }, [wake]);

  return (
    <div className="bed" onClick={wake}>
      <svg viewBox="0 0 400 260" aria-label="a cozy bed under the moon">
        <path fill="#f4e7a1" d="M330 22a34 34 0 1 0 30 52 28 28 0 1 1-30-52z" />
        {[[40, 40], [92, 20], [150, 56], [236, 28], [280, 90], [60, 100]].map(([x, y]) => (
          <circle key={x} className="twinkle" cx={x} cy={y} r="2.5" fill="#fff" />
        ))}
        <rect x="52" y="112" width="22" height="124" rx="9" fill="#7a5236" />
        <rect x="334" y="158" width="18" height="78" rx="8" fill="#7a5236" />
        <rect x="64" y="180" width="278" height="34" rx="12" fill="#e9e7f5" />
        <rect x="80" y="154" width="78" height="32" rx="15" fill="#fff" />
        <path fill="#8b7bff" d="M150 176c50-16 130-10 192 0v32H150z" />
        <path fill="#a89cff" d="M150 176q14 14 14 32h-14z" />
        <rect x="64" y="208" width="278" height="12" rx="5" fill="#96684a" />
        {[0, 1, 2].map((i) => (
          <text key={i} className="zzz" x={150 + i * 20} y={138 - i * 22} fontSize={16 + i * 5} style={{ animationDelay: `${i * 0.8}s` }}>
            z
          </text>
        ))}
      </svg>
      <p>good night</p>
      <span>click to wake up</span>
    </div>
  );
}

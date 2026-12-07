/** Small filled line chart. `null` values leave a gap (a failed connection test). */
export default function Chart({ values, max, label, slots = 90 }: { values: (number | null)[]; max?: number; label: string; slots?: number }) {
  const W = 300;
  const H = 64;
  const top = max ?? Math.max(1, ...values.map((v) => v ?? 0)) * 1.15;
  const x = (i: number) => ((slots - values.length + i) / (slots - 1)) * W;
  const y = (v: number) => H - 1 - (Math.min(v, top) / top) * (H - 2);

  const runs: [number, number][][] = [[]];
  values.forEach((v, i) => {
    if (v === null) runs.push([]);
    else runs[runs.length - 1].push([x(i), y(v)]);
  });

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      {runs
        .filter((r) => r.length > 1)
        .map((r, i) => {
          const line = r.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
          return (
            <g key={i}>
              <polygon points={`${r[0][0]},${H} ${line} ${r[r.length - 1][0]},${H}`} />
              <polyline points={line} />
            </g>
          );
        })}
    </svg>
  );
}

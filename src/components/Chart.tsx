// Minimal dependency-free SVG line chart.
export default function LineChart({ points, low, high, unit, color = '#0277bd', height = 160 }: { points: { label: string; value: number }[]; low?: number | null; high?: number | null; unit?: string; color?: string; height?: number }) {
  if (!points.length) return null
  const W = 520, H = height, P = 34
  const vals = points.map((p) => p.value).concat([low ?? NaN, high ?? NaN].filter((v) => !isNaN(v)))
  let mn = Math.min(...vals), mx = Math.max(...vals); if (mn === mx) { mn -= 1; mx += 1 }
  const pad = (mx - mn) * 0.15; mn -= pad; mx += pad
  const x = (i: number) => P + (points.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (points.length - 1))
  const y = (v: number) => H - P + 6 - ((v - mn) / (mx - mn)) * (H - 2 * P)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Trend chart">
      {low != null && high != null && <rect x={P} y={y(high)} width={W - 2 * P} height={Math.max(0, y(low) - y(high))} fill="#dcfce7" />}
      {high != null && <><line x1={P} x2={W - P} y1={y(high)} y2={y(high)} stroke="#16a34a" strokeDasharray="4 4" /><text x={W - P} y={y(high) - 4} fontSize="10" textAnchor="end" fill="#15803d">printed upper {high}</text></>}
      {low != null && <><line x1={P} x2={W - P} y1={y(low)} y2={y(low)} stroke="#16a34a" strokeDasharray="4 4" /><text x={W - P} y={y(low) + 12} fontSize="10" textAnchor="end" fill="#15803d">printed lower {low}</text></>}
      <polyline fill="none" stroke={color} strokeWidth="3" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
      {points.map((p, i) => (
        <g key={i}><circle cx={x(i)} cy={y(p.value)} r="5" fill={color} /><text x={x(i)} y={y(p.value) - 9} fontSize="11" textAnchor="middle" fontWeight="700">{p.value}{unit ? ` ${unit}` : ''}</text><text x={x(i)} y={H - 6} fontSize="10" textAnchor="middle" fill="#64748b">{p.label}</text></g>
      ))}
    </svg>
  )
}

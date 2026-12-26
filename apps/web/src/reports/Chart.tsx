/** Tek serili grafik (Recharts). Renkler yalnızca token; ayrı parça olarak yüklenir. */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ChartPoint {
  label: string;
  value: number | null;
}

interface Props {
  kind: 'line' | 'bar';
  points: ChartPoint[];
  unit: string;
}

const tick = { fill: 'var(--steel-text)', fontSize: 13 };

export default function Chart({ kind, points, unit }: Props) {
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis dataKey="label" tick={tick} tickLine={false} stroke="var(--line)" minTickGap={16} />
      <YAxis tick={tick} tickLine={false} axisLine={false} width={48} />
      <Tooltip
        formatter={(v) => [`${Number(v).toLocaleString('tr-TR')} ${unit}`, '']}
        separator=""
        cursor={{ stroke: 'var(--line)', fill: 'var(--line)' }}
        contentStyle={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--r-row)',
          color: 'var(--ink)',
        }}
        itemStyle={{ color: 'var(--ink)' }}
      />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={240}>
      {kind === 'line' ? (
        <LineChart data={points}>
          {axes}
          <Line
            dataKey="value"
            stroke="var(--ink)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      ) : (
        <BarChart data={points}>
          {axes}
          <Bar dataKey="value" fill="var(--ink)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

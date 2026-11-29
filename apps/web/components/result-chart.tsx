'use client';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
export function ResultChart({
  rows,
}: {
  rows: { name: string; download: number | null; upload: number | null }[];
}) {
  return (
    <div
      className="chart"
      role="img"
      aria-label="Line chart of download and upload in Mbps. The underlying values appear in the measurement table."
    >
      <ResponsiveContainer>
        <LineChart data={rows}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="name" stroke="var(--muted)" minTickGap={26} />
          <YAxis stroke="var(--muted)" width={49} />
          <Tooltip
            formatter={(value, name) => [
              typeof value === 'number'
                ? value.toFixed(1) + ' Mbps'
                : 'Unavailable',
              name === 'download' ? 'Download' : 'Upload',
            ]}
            contentStyle={{
              background: 'var(--surface)',
              border: '1px solid var(--line)',
              color: 'var(--text)',
            }}
          />
          <Line
            type="monotone"
            dataKey="download"
            stroke="var(--cyan)"
            dot={{ r: 2 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="upload"
            stroke="var(--violet)"
            strokeDasharray="5 3"
            dot={{ r: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
export default function Distribution({ dist }) {
  return (
    <ResponsiveContainer width="100%" height={dist.length * 46 + 50}>
      <BarChart layout="vertical" data={dist}>
        <XAxis type="number" allowDecimals={false} />
        <YAxis type="category" width={135} fontSize={12} dataKey="name" />
        <Tooltip />
        <Bar dataKey="orders" fill="#f56222" radius={6} />
      </BarChart>
    </ResponsiveContainer>
  );
}

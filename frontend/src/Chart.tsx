import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { money } from "./api";
export default function Chart({
  days,
}: {
  days: { day: string; Credits: number; Debits: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={225}>
      <AreaChart data={days} margin={{ right: 20, top: 16 }}>
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <XAxis dataKey="day" minTickGap={25} />
        <YAxis
          width={62}
          tickFormatter={(x) =>
            "₹" + (x >= 100000 ? x / 100000 + "k" : x / 100)
          }
        />
        <Tooltip formatter={(x) => money(Number(x))} />
        {(["Credits", "Debits"] as const).map((k, i) => (
          <Area
            key={k}
            dataKey={k}
            stroke={i ? "#3567ed" : "#009979"}
            fill={i ? "#3567ed" : "#009979"}
            strokeWidth={2.5}
            type="monotone"
            fillOpacity={0.08}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

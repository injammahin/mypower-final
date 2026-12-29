import { useState } from "react";
import { DataTable } from "./shared";
import { Button } from "@/components/ui/button";
import { dayKey, taka } from "@/lib/utils";

const DAY = 864e5;
const compact = (n) => (n >= 1e5 ? `${+(n / 1e5).toFixed(1)} lakh` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n));
const short = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });

/** Order value per day, or per week when the period is longer than a month. Dates are Bangladesh days. */
export function perDay(orders, from, to) {
  const start = new Date(`${from}T12:00:00+06:00`).getTime();
  const days = Math.round((new Date(`${to}T12:00:00+06:00`).getTime() - start) / DAY) + 1;
  const step = days > 31 ? 7 : 1;
  const totals = new Map();
  for (const o of orders) {
    const t = totals.get(dayKey(o.createdAt)) ?? { value: 0, count: 0 };
    totals.set(dayKey(o.createdAt), { value: t.value + o.totals.total, count: t.count + 1 });
  }
  return [...Array(Math.ceil(days / step))].map((_, i) => {
    const first = start + i * step * DAY;
    const last = Math.min(first + (step - 1) * DAY, start + (days - 1) * DAY);
    const bar = { key: dayKey(first), short: short(first), label: step > 1 && last > first ? `${short(first)} to ${short(last)}` : short(first), value: 0, count: 0 };
    for (let d = first; d <= last; d += DAY) {
      const t = totals.get(dayKey(d));
      if (t) {
        bar.value += t.value;
        bar.count += t.count;
      }
    }
    return bar;
  });
}

/** One series, so the panel title names it and there is no legend. The table holds the same numbers. */
export function TrendChart({ days }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const top = Math.max(...days.map((d) => d.value), 1);
  const unit = 10 ** Math.floor(Math.log10(top));
  const max = [1, 2, 2.5, 5, 10].map((k) => k * unit).find((x) => x >= top);
  const peak = days.reduce((a, b) => (b.value > a.value ? b : a));
  const every = Math.ceil(days.length / 7);
  return (
    <div>
      {table ? (
        <div className="max-h-72 overflow-y-auto">
          <DataTable rows={days} cols={[["Date", (d) => d.label], ["Orders", (d) => d.count, true], ["Value", (d) => taka(d.value), true]]} />
        </div>
      ) : (
        <div className="p-5 pt-8">
          <div className="relative ml-14 h-56" onMouseLeave={() => setHover(null)}>
            {[0, 0.5, 1].map((k) => (
              <div key={k} className="absolute inset-x-0 border-t" style={{ bottom: `${k * 100}%` }}>
                <span className="absolute -left-14 w-12 -translate-y-1/2 text-right text-xs tabular-nums text-muted-foreground">{compact(max * k)}</span>
              </div>
            ))}
            <div className="absolute inset-0 flex items-end">
              {days.map((d, i) => (
                <button
                  key={d.key}
                  type="button"
                  aria-label={`${d.label}: ${taka(d.value)}, ${d.count} orders`}
                  onMouseEnter={() => setHover(d)}
                  onFocus={() => setHover(d)}
                  onBlur={() => setHover(null)}
                  className="group relative flex h-full min-w-0 grow basis-0 cursor-default items-end justify-center px-px"
                >
                  <span className="w-[62%] max-w-6 rounded-t bg-chart transition-opacity group-hover:opacity-75" style={{ height: `${(d.value / max) * 100}%` }} />
                  {d === peak && d.value > 0 && !hover && (
                    <span className="absolute whitespace-nowrap text-xs" style={{ bottom: `calc(${(d.value / max) * 100}% + 4px)` }}>
                      {compact(d.value)}
                    </span>
                  )}
                  {hover === d && (
                    <span
                      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border bg-card px-3 py-2 text-left text-sm shadow-lg"
                      style={{
                        bottom: `min(calc(${(d.value / max) * 100}% + 6px), 75%)`,
                        ...(i < days.length * 0.2 ? { left: 0 } : i > days.length * 0.8 ? { right: 0 } : {}),
                      }}
                    >
                      <span className="block text-base">{taka(d.value)}</span>
                      <span className="text-muted-foreground">
                        {d.label}, {d.count} {d.count === 1 ? "order" : "orders"}
                      </span>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-14 mt-2 flex">
            {days.map((d, i) => (
              <span key={d.key} className="flex h-4 w-0 grow justify-center whitespace-nowrap text-xs text-muted-foreground">
                {(days.length - 1 - i) % every === 0 ? d.short : ""}
              </span>
            ))}
          </div>
        </div>
      )}
      <Button variant="ghost" size="sm" className="mb-2 ml-2 text-muted-foreground" onClick={() => setTable(!table)}>
        {table ? "Show chart" : "Show as a table"}
      </Button>
    </div>
  );
}

/** Horizontal bars, longest first. `rows`: { name, value } */
export function Bars({ rows, format = taka }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-4 p-5">
      {rows.map((r) => (
        <li key={r.name}>
          <p className="mb-1.5 flex justify-between gap-3 text-sm">
            <span className="truncate">{r.name}</span>
            <span className="tabular-nums">{format(r.value)}</span>
          </p>
          <span className="block h-2 rounded-r bg-chart" style={{ width: `${r.value ? Math.max((r.value / top) * 100, 0.6) : 0}%` }} />
        </li>
      ))}
    </ul>
  );
}

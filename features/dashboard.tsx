import { useState } from "react";
import Link from "next/link";
import {
  Wallet,
  ShoppingBag,
  Users,
  TrendingUp,
  TrendingDown,
  Plus,
  CalendarDays,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { day, Sale, sum, valid } from "../lib/model";
import {
  useDB,
  useMoney,
  Select,
  Input,
  Table,
  ImageBox,
  csv,
  Empty,
} from "../components/ui";
export const profit = (a: Sale[]) =>
  a.reduce((v, o) => v + o.total - o.tax - o.cost, 0);
export function ranking(a: Sale[]) {
  let m: Record<string, number> = {};
  a.forEach((o) => o.items.forEach((l) => (m[l.id] = (m[l.id] || 0) + l.q)));
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
export function Range({
  start,
  end,
  S,
  E,
}: {
  start: string;
  end: string;
  S: (s: string) => void;
  E: (s: string) => void;
}) {
  let [mode, M] = useState("7 วันที่ผ่านมา");
  return (
    <div className="row">
      <div className="relative">
        <CalendarDays className="absolute left-3 top-3 pointer-events-none" />
        <div className="date">
          <Select
            value={mode}
            options={["วันนี้", "7 วันที่ผ่านมา", "30 วันที่ผ่านมา", "กำหนดเอง"]}
            on={(x) => {
              M(x);
              if (x !== "กำหนดเอง") {
                E(day());
                S(day(1 - (parseInt(x) || 1)));
              }
            }}
          />
        </div>
      </div>
      {mode === "กำหนดเอง" && (
        <>
          <Input
            type="date"
            max={end}
            value={start}
            onChange={(e) => e.target.value && S(e.target.value)}
          />
          <Input
            type="date"
            min={start}
            value={end}
            onChange={(e) => e.target.value && E(e.target.value)}
          />
        </>
      )}
    </div>
  );
}
export function Dashboard({ reports = false }: { reports?: boolean }) {
  let d = useDB(),
    f = useMoney(),
    [start, S] = useState(day(-6)),
    [end, E] = useState(day()),
    [type, T] = useState("กราฟเส้น"),
    [report, R] = useState("ยอดขาย");
  let sales = d.orders.filter(valid),
    a = sales.filter((o) => o.date >= start && o.date <= end);
  let n = Math.max(
    1,
    Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1,
  );
  let date = (i: number) =>
    new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10);
  let prior = sales.filter((o) => o.date >= date(-n) && o.date < start);
  let series = Array.from({ length: Math.min(n, 366) }, (_, i) => {
    let j = Math.floor((i * n) / Math.min(n, 366)),
      k = Math.floor(((i + 1) * n) / Math.min(n, 366)),
      rows = a.filter((o) => o.date >= date(j) && o.date < date(k));
    return {
      name: new Date(date(j)).toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
      }),
      sales: sum(rows),
      previous: sum(
        prior.filter((o) => o.date >= date(j - n) && o.date < date(k - n)),
      ),
      profit: profit(rows),
      orders: rows.length,
      customers: new Set(rows.map((o) => o.customer).filter(Boolean)).size,
    };
  });
  if (n === 1)
    series = Array.from({ length: 8 }, (_, i) => {
      let matches = (o: Sale) => Math.floor(parseInt(o.time) / 3) === i;
      let rows = a.filter(matches);
      return {
        name: i * 3 + ":00",
        sales: sum(rows),
        previous: sum(prior.filter(matches)),
        profit: profit(rows),
        orders: rows.length,
        customers: new Set(rows.map((o) => o.customer).filter(Boolean)).size,
      };
    });
  let channels = ["POS", "Online", "Other", "Restaurant"]
    .map((x, i) => ({
      name: ["หน้าร้าน (POS)", "ออนไลน์", "อื่น ๆ", "ร้านอาหาร"][i],
      v: sum(a.filter((o) => o.source === x)),
      color: ["var(--blue)", "#14b8a6", "#f9ac36", "#9461ed"][i],
    }))
    .filter((x) => x.v);
  let total = sum(a),
    angle = 0,
    gradient = channels
      .map((x) => {
        let from = angle;
        angle += (360 * x.v) / total;
        return (
          x.color +
          " " +
          from +
          "deg " +
          Math.max(from, angle - 2) +
          "deg, var(--paper) " +
          Math.max(from, angle - 2) +
          "deg " +
          angle +
          "deg"
        );
      })
      .join(",");
  let categories: Record<string, number> = {};
  a.forEach((o) => {
    let gross = o.items.reduce((v, l) => v + l.q * l.price, 0);
    o.items.forEach(
      (l) =>
        (categories[l.category] =
          (categories[l.category] || 0) +
          (o.total * l.price * l.q) / (gross || 1)),
    );
  });
  let expenses = d.lists.finance.filter(
    (x) => x.date >= start && x.date <= end && x.kind === "รายจ่าย",
  );
  let key: "customer" | "staff" | "pay" | "date" =
    report === "ลูกค้า"
      ? "customer"
      : report === "พนักงาน"
        ? "staff"
        : report === "วิธีชำระเงิน"
          ? "pay"
          : "date";
  let data =
    report === "คลังสินค้า"
      ? d.lists.products.map((x) => [x.name, x.stock])
      : report === "รายจ่าย"
        ? expenses.map((x) => [x.date + " " + x.name, x.amount])
        : Object.entries(Object.groupBy(a, (o) => o[key])).map(([k, v]) => [
            d.lists[key === "staff" ? "employees" : "customers"].find(
              (x) => x.id === k,
            )?.name ||
              k ||
              "ทั่วไป",
            report === "กำไร" ? profit(v!) : sum(v!),
          ]);
  let today = sales.filter((o) => o.date === day()),
    month = sales.filter((o) => o.date.startsWith(day().slice(0, 7)));
  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h1>{reports ? "รายงานและสถิติ" : "ภาพรวมธุรกิจ"}</h1>
          <p>{new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}</p>
        </div>
        <div className="row">
          <Range {...{ start, end, S, E }} />
          {!reports && d.modules.includes("pos") && (
            <Link href="/pos" className="btn primary">
              <Plus />
              สร้างการขาย
            </Link>
          )}
        </div>
      </div>
      <div className="stats">
        {["ยอดขายรวม", "กำไรขั้นต้น", "คำสั่งซื้อ", "ลูกค้าที่ซื้อ"].map((title, i) => {
          let Icon = [Wallet, TrendingUp, ShoppingBag, Users][i],
            color = ["var(--blue)", "#0bb487", "#8957eb", "#f59121"][i],
            metric = (s: Sale[]) =>
              [
                sum(s),
                profit(s),
                s.length,
                new Set(s.map((o) => o.customer).filter(Boolean)).size,
              ][i],
            v = metric(a),
            old = metric(prior),
            diff = old ? ((v - old) * 100) / old : 0,
            Trend = diff >= 0 ? TrendingUp : TrendingDown;
          return (
            <section key={title} className="card stat">
              <div className="row">
                <span
                  className="icon"
                  style={{
                    color,
                    background:
                      "color-mix(in srgb," + color + " 11%,transparent)",
                  }}
                >
                  <Icon />
                </span>
                {title}
              </div>
              <strong>{i < 2 ? f(v) : v.toLocaleString()}</strong>
              <div className="row spread">
                <span
                  className="badge row"
                  style={
                    diff < 0
                      ? { color: "#ef4444", background: "#ef444415" }
                      : {}
                  }
                >
                  <Trend />
                  {old ? Math.abs(diff).toFixed(1) + "%" : "—"}
                </span>
                <div style={{ width: "50%", height: 37 }}>
                  <ResponsiveContainer>
                    <AreaChart data={series}>
                      <defs>
                        <linearGradient
                          id={"s" + i}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop stopColor={color} stopOpacity=".27" />
                          <stop
                            offset="100%"
                            stopColor={color}
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone"
                        stroke={color}
                        strokeWidth={2}
                        fill={"url(#s" + i + ")"}
                        dataKey={["sales", "profit", "orders", "customers"][i]}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <div className="split">
        <section className="card stack">
          <div className="row spread">
            <h2>แนวโน้มยอดขาย</h2>
            <Select value={type} on={T} options={["กราฟเส้น", "กราฟแท่ง"]} />
          </div>
          <div className="row">
            <small>
              <i />
              ช่วงที่เลือก
            </small>
            <small>
              <i style={{ background: "#aebcd4" }} />
              ช่วงก่อนหน้า
            </small>
          </div>
          <div style={{ height: 230, minWidth: 0 }}>
            <ResponsiveContainer>
              {(() => {
                let Chart = type === "กราฟเส้น" ? AreaChart : BarChart;
                return (
                  <Chart data={series} margin={{ right: 18, top: 10 }}>
                    <defs>
                      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                        <stop stopColor="var(--blue)" stopOpacity=".23" />
                        <stop
                          offset="100%"
                          stopColor="var(--blue)"
                          stopOpacity=".01"
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      stroke="var(--line)"
                      strokeDasharray="4 4"
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      dy={10}
                      fontSize={11}
                      stroke="var(--muted)"
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      fontSize={11}
                      width={52}
                      stroke="var(--muted)"
                      tickFormatter={(x) => x.toLocaleString()}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--paper)",
                        borderRadius: 12,
                      }}
                    />
                    {type === "กราฟเส้น" ? (
                      <>
                        <Area
                          isAnimationActive={false}
                          dataKey="previous"
                          name="ก่อนหน้า"
                          stroke="#abbbd6"
                          strokeWidth={2}
                          strokeDasharray="5 5"
                          fill="none"
                          type="monotone"
                        />
                        <Area
                          isAnimationActive={false}
                          dataKey="sales"
                          name="ยอดขาย"
                          type="monotone"
                          strokeWidth={3}
                          stroke="var(--blue)"
                          fill="url(#fade)"
                          dot={{ r: 4, fill: "var(--paper)", strokeWidth: 2 }}
                        />
                      </>
                    ) : (
                      <Bar
                        isAnimationActive={false}
                        dataKey="sales"
                        name="ยอดขาย"
                        fill="var(--blue)"
                      />
                    )}
                  </Chart>
                );
              })()}
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card stack">
          <h2>ยอดขายตามช่องทาง</h2>
          {total ? (
            <>
              <div
                className="ring"
                style={{ background: "conic-gradient(" + gradient + ")" }}
              >
                <div>
                  <p>ยอดขายรวม</p>
                  <b>{f(total)}</b>
                </div>
              </div>
              <div>
                {channels.map((x) => (
                  <div key={x.name} className="row py-1 text-[13px]">
                    <span>
                      <i style={{ background: x.color }} />
                      {x.name}
                    </span>
                    <b className="ml-auto">{f(x.v)}</b>
                    <p className="w-14 text-right">
                      {((100 * x.v) / total).toFixed(1)}%
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Empty />
          )}
        </section>
      </div>
      {reports ? (
        <section className="card stack">
          <div className="row">
            <Select
              options={[
                "ยอดขาย",
                "กำไร",
                "คลังสินค้า",
                "รายจ่าย",
                "ลูกค้า",
                "พนักงาน",
                "วิธีชำระเงิน",
              ]}
              value={report}
              on={R}
            />
            <button
              onClick={() =>
                csv(data.map(([name, value]) => ({ name, value })))
              }
            >
              Export CSV
            </button>
            <button onClick={() => print()}>พิมพ์</button>
          </div>
          <Table heads={[report, "รวม"]} rows={data} printable />
        </section>
      ) : (
        <>
          <div className="split">
            <section className="card stack">
              <div className="row spread">
                <h2>คำสั่งซื้อล่าสุด</h2>
                <Link href="/orders" className="link row">
                  ดูทั้งหมด <ArrowRight />
                </Link>
              </div>
              <Table
                heads={["เลขที่", "ลูกค้า", "ยอดรวม", "สถานะ"]}
                rows={d.orders.slice(0, 5).map((o) => [
                  <Link className="link" href={"/orders?q=" + o.id}>
                    {o.id}
                  </Link>,
                  d.lists.customers.find((x) => x.id === o.customer)?.name ||
                    "ทั่วไป",
                  f(o.total),
                  <span className="badge">{o.status}</span>,
                ])}
              />
            </section>
            <section className="card stack">
              <div className="row spread">
                <h2>สินค้าขายดี</h2>
                <Link className="link row" href="/products">
                  ดูทั้งหมด <ArrowRight />
                </Link>
              </div>
              {ranking(a)
                .slice(0, 5)
                .map(([k, n]) => {
                  let p = d.lists.products.find((x) => x.id === k)!;
                  return (
                    <div key={k} className="row">
                      <ImageBox p={p} />
                      {p.name}
                      <b className="ml-auto">{n} ชิ้น</b>
                    </div>
                  );
                })}
            </section>
          </div>
          <section className="card row spread">
            <b>วันนี้ {f(sum(today))}</b>
            <b>เดือนนี้ {f(sum(month))}</b>รายรับจากยอดขาย {f(total)} • รายจ่าย{" "}
            {f(expenses.reduce((v, x) => v + +x.amount, 0))} • ลูกค้า{" "}
            {d.lists.customers.length} • ใกล้หมด{" "}
            {
              d.lists.products.filter((x) => +x.stock <= +x.min && !x.disabled)
                .length
            }
          </section>
          <section className="card stack">
            <h2>ยอดขายตามหมวดหมู่</h2>
            {Object.entries(categories).map(([k, v]) => (
              <div key={k} className="row spread">
                {k}
                <b>{f(v)}</b>
              </div>
            ))}
            {d.modules.includes("ai-assistant") && (
              <Link href="/ai-assistant" className="row link">
                <Sparkles />
                AI Demo · ยอดขายต่างจากช่วงก่อน {f(total - sum(prior))}{" "}
                วิเคราะห์เพิ่มเติม
              </Link>
            )}
          </section>
        </>
      )}
    </div>
  );
}

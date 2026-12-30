import { useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Input, Select, Table, useDB, useMoney, csv } from "../components/ui";
import { day, sum, valid } from "../lib/model";
import { save, toast } from "../lib/service";
import { Records } from "./records";
import { Commerce } from "./commerce";
import { profit, ranking } from "./dashboard";
export function Restaurant({ path, q }: { path: string; q: string }) {
  let d = useDB(),
    f = useMoney(),
    [ids, A] = useState<string[]>([]),
    [people, P] = useState(1),
    [pay, Y] = useState(d.config.payments.split(",")[0]);
  let pending = d.orders.filter((o) => o.status === "รอชำระ"),
    selected = pending.filter((o) => ids.includes(o.id)),
    states = ["กำลังเตรียม", "พร้อมเสิร์ฟ", "เสิร์ฟแล้ว"];
  let table = (id: string) =>
    d.lists.tables.find((t) => t.id === id)?.name || "กลับบ้าน";
  let total = sum(selected),
    part = Math.floor((total * 100) / people) / 100;
  return (
    <div className="stack">
      <div className="row">
        {["tables", "kitchen", ""].map((k, i) => (
          <Link
            key={k}
            className="btn"
            href={k ? "/restaurant/" + k : "/restaurant"}
          >
            {["ผังโต๊ะ", "จอครัว KDS", "สั่งกลับบ้าน"][i]}
          </Link>
        ))}
      </div>
      {path === "restaurant/kitchen" ? (
        <>
          <h1>จอครัว</h1>
          <div className="catalog">
            {d.orders
              .filter((o) => o.kitchen && o.kitchen !== states[2])
              .map((o) => (
                <section key={o.id} className="card stack">
                  <h2>{table(o.table)}</h2>
                  {o.id} {o.time}
                  {o.items.map((l) => (
                    <b key={l.id}>
                      {l.name} × {l.q}
                    </b>
                  ))}
                  {o.kitchen}
                  <button
                    className="primary"
                    onClick={() =>
                      save(
                        (x) =>
                          (x.orders.find((a) => a.id === o.id)!.kitchen =
                            states[states.indexOf(o.kitchen) + 1]),
                        "อัปเดตครัว",
                      )
                    }
                  >
                    {states[states.indexOf(o.kitchen) + 1]}
                  </button>
                </section>
              ))}
          </div>
        </>
      ) : path === "restaurant/tables" ? (
        <>
          <h1>ผังโต๊ะ</h1>
          <div className="catalog">
            {d.lists.tables.map((t) => (
              <Link
                className="card stack"
                key={t.id}
                href={"/restaurant?q=" + t.id}
              >
                <h2>
                  {t.name} {t.zone}
                </h2>
                <span className="badge">{t.status}</span>
                {f(sum(pending.filter((o) => o.table === t.id)))}
              </Link>
            ))}
          </div>
          <Records path="tables" />
        </>
      ) : (
        <>
          <Commerce path="restaurant" table={q} />
          <section className="card row">
            <QRCodeSVG value={location.origin + "/restaurant?q=" + q} />
            ตัวอย่าง QR เมนู • {table(q)} (เครื่องเดียว)
          </section>
        </>
      )}
      <section className="card stack">
        <h2>เรียกเก็บเงิน • เลือกหนึ่งหรือหลายบิล</h2>
        {!pending.length && <p>ไม่มีบิลค้าง</p>}
        {pending.map((o) => (
          <label className="row" key={o.id}>
            <input
              type="checkbox"
              checked={ids.includes(o.id)}
              onChange={(e) =>
                A(
                  e.target.checked
                    ? [...ids, o.id]
                    : ids.filter((i) => i !== o.id),
                )
              }
            />
            {o.id} {table(o.table)} • {o.kitchen} • {f(o.total)}
          </label>
        ))}
        {!!selected.length && (
          <>
            <Input
              label="หารเท่ากัน (คน)"
              type="number"
              min="1"
              value={people}
              onChange={(e) =>
                P(Math.min(100, Math.max(1, Math.floor(+e.target.value))))
              }
            />
            <p>
              คนละ {f(part)} • คนสุดท้าย {f(total - part * (people - 1))}
            </p>
            <Select options={d.config.payments.split(",")} value={pay} on={Y} />
            <button
              className="primary"
              onClick={() => {
                save((x) => {
                  for (let o of x.orders)
                    if (ids.includes(o.id) && o.status === "รอชำระ") {
                      o.status = "สำเร็จ";
                      o.pay = pay;
                      o.settlement = {
                        bills: selected.map((o) => o.id),
                        amounts: Array.from({ length: people }, (_, i) =>
                          i === people - 1
                            ? Math.round((total - part * i) * 100) / 100
                            : part,
                        ),
                      };
                      let t = x.lists.tables.find((t) => t.id === o.table);
                      if (
                        t &&
                        !x.orders.some(
                          (a) => a.table === o.table && a.status === "รอชำระ",
                        )
                      )
                        t.status = "ทำความสะอาด";
                    }
                }, "รับชำระ Demo");
                A([]);
              }}
            >
              รับชำระรวม {f(total)}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
export function Finance() {
  let d = useDB(),
    f = useMoney(),
    [date, D] = useState(day()),
    [mode, M] = useState("รายวัน");
  let match = (v: string) =>
      v.startsWith(date.slice(0, mode === "รายวัน" ? 10 : 7)),
    orders = d.orders.filter((o) => valid(o) && match(o.date)),
    rows = d.lists.finance.filter((x) => match(x.date)),
    income = (kind: string) =>
      rows.filter((x) => x.kind === kind).reduce((s, x) => s + +x.amount, 0),
    incoming = sum(orders) + income("รายรับ"),
    out = income("รายจ่าย");
  let summary = [
    ["รายรับรวมขาย", incoming],
    ["รายจ่าย", out],
    ["ต้นทุนสินค้า", orders.reduce((s, o) => s + o.cost, 0)],
    ["กำไรขั้นต้น", profit(orders)],
    ["กระแสเงินสดสุทธิ", incoming - out],
  ];
  return (
    <div className="stack">
      <section className="card stack">
        <h2>สรุปการเงินเบื้องต้น • Demo</h2>
        <div className="row">
          <Input type="date" value={date} onChange={(e) => D(e.target.value)} />
          <Select value={mode} options={["รายวัน", "รายเดือน"]} on={M} />
          <button
            onClick={() =>
              csv(summary.map(([name, value]) => ({ date, name, value })))
            }
          >
            CSV สรุป
          </button>
          <button onClick={() => print()}>พิมพ์</button>
        </div>
        <Table
          heads={["รายการ", "รวม"]}
          rows={summary.map(([k, v]) => [k, f(+v)])}
        />
      </section>
      <Records path="finance" />
    </div>
  );
}
export function Assistant() {
  let d = useDB(),
    f = useMoney(),
    [chat, C] = useState<string[]>([]),
    [q, Q] = useState("");
  let sales = d.orders.filter(valid),
    today = sales.filter((o) => o.date === day()),
    best =
      d.lists.products.find((x) => x.id === ranking(sales)[0]?.[0])?.name ||
      "ยังไม่มี",
    low =
      d.lists.products
        .filter((x) => !x.disabled && +x.stock <= +x.min)
        .map((p) => p.name)
        .join(", ") || "ไม่มี";
  function ask(v: string) {
    if (!v.trim()) return;
    let reply = v.includes("กำไร")
      ? "กำไรขั้นต้นเดือนนี้ " +
        f(profit(sales.filter((o) => o.date.startsWith(day().slice(0, 7)))))
      : v.includes("หมด")
        ? "ควรเติม " + low
        : v.includes("โปร")
          ? "ลองจัดชุด " + best + " ร่วมกับสินค้าสต๊อกสูง"
          : v.includes("คอนเทนต์")
            ? "ลองโพสต์ “รู้หรือยังว่าทำไม " +
              best +
              " ถึงขายดีที่ " +
              d.config.shop +
              "?”"
            : v.includes("ขายดี")
              ? "ยอดนิยม " + best
              : v.includes("ลูกค้า")
                ? "ลูกค้าที่ซื้อวันนี้ " +
                  new Set(today.map((o) => o.customer).filter(Boolean)).size +
                  " ราย"
                : "วันนี้ " + today.length + " บิล รวม " + f(sum(today));
    C([...chat, v, reply]);
    Q("");
  }
  return (
    <section className="card stack">
      <h1>ผู้ช่วย AI</h1>
      <p>Demo • ตอบด้วยกฎจากข้อมูลร้าน ยังไม่ได้เชื่อมต่อ AI API</p>
      <h2>
        วันนี้ {f(sum(today))} • {today.length} บิล
      </h2>
      <div className="row">
        {[
          "ยอดขายวันนี้",
          "สินค้าขายดี",
          "สินค้าใกล้หมด",
          "กำไรเดือนนี้",
          "แนะนำโปรโมชัน",
          "ลูกค้า",
          "ไอเดียคอนเทนต์",
        ].map((v) => (
          <button key={v} onClick={() => ask(v)}>
            {v}
          </button>
        ))}
      </div>
      {chat.map((s, i) => (
        <div key={i} className={i % 2 ? "card" : "text-right"}>
          {s}
        </div>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input
          className="flex-1"
          value={q}
          placeholder="ถามเกี่ยวกับร้าน..."
          onChange={(e) => Q(e.target.value)}
        />
        <button className="primary">ส่ง</button>
      </form>
    </section>
  );
}

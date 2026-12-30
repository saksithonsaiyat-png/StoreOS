import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Minus, Plus } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  useDB,
  useMoney,
  Modal,
  ImageBox,
  Input,
  Select,
  Empty,
  Table,
} from "../components/ui";
import { Bill, Row, blank, Sale, valid, id } from "../lib/model";
import { save, sell, active, quote, toast, reverse } from "../lib/service";
export function Receipt({
  order: o,
  close,
}: {
  order: Sale;
  close: () => void;
}) {
  let { config: c } = useDB(),
    f = useMoney();
  return (
    <Modal title={c.shop + " • " + o.id} close={close}>
      <div className="stack">
        <p>
          {c.branch} {o.date} {o.time} • {o.status} {o.shipping} {o.kitchen}
        </p>
        {o.address}
        {o.items.map((l, i) => (
          <div key={i} className="row spread">
            {l.name} × {l.q}
            <b>{f(l.price * l.q)}</b>
          </div>
        ))}
        <p>
          ส่วนลด {f(o.discount)} • ภาษี {f(o.tax)}
        </p>
        <h2>
          รวม {f(o.total)} • {o.pay} Demo
        </h2>
        {o.settlement && (
          <div>
            <p>ชำระร่วม • {o.settlement.bills.join(", ")}</p>
            {o.settlement.amounts.map((n, i) => (
              <div key={i}>
                ส่วนที่ {i + 1} • {f(n)}
              </div>
            ))}
          </div>
        )}
        {c.receipt}
        <button onClick={() => print()}>พิมพ์ใบเสร็จ</button>
      </div>
    </Modal>
  );
}
export function Commerce({
  path,
  table = "",
}: {
  path: string;
  table?: string;
}) {
  let d = useDB(),
    c = d.config,
    f = useMoney(),
    router = useRouter(),
    online = path.startsWith("store"),
    restaurant = path === "restaurant",
    key = online ? "store" : restaurant ? "meal" + table : "pos",
    b = { ...(d.bills[key] || blank()), table },
    products = d.lists.products.filter((x) => !x.disabled);
  let [search, Q] = useState(""),
    [category, C] = useState("ทั้งหมด"),
    [pay, Y] = useState(c.payments.split(",")[0]),
    [cash, H] = useState(""),
    [receipt, R] = useState(""),
    [detail, A] = useState<Row>(),
    [photo, I] = useState(0),
    [held, L] = useState(false);
  function patch(v: Partial<Bill>) {
    save((x) => (x.bills[key] = { ...b, ...v }));
  }
  function qty(pid: string, n: number, off?: number) {
    let found = b.items.find((l) => l.id === pid),
      p = products.find((x) => x.id === pid);
    if (n > 0 && (!p || n > +p.stock)) return toast("สต๊อกไม่เพียงพอ");
    patch({
      items: found
        ? b.items
            .map((l) => (l.id === pid ? { ...l, q: n, off: off ?? l.off } : l))
            .filter((l) => l.q > 0)
        : [...b.items, { id: pid, q: n, off: 0 }],
    });
  }
  function add(p: Row) {
    qty(p.id, 1 + (b.items.find((l) => l.id === p.id)?.q || 0));
  }
  if (online) b.customer = d.profile.id || "";
  let a = quote(d, b),
    checkout = path === "store/checkout",
    profile = d.profile;
  function submit() {
    let number = "";
    if (
      online &&
      (!profile.name?.trim() ||
        !profile.phone?.trim() ||
        !profile.address?.trim())
    )
      return toast("กรอกข้อมูลจัดส่งก่อน");
    if (
      save(
        (x) => {
          let bill = { ...b };
          if (online) {
            bill.customer = profile.id || id();
            x.profile.id = bill.customer;
            if (!x.lists.customers.some((y) => y.id === bill.customer))
              x.lists.customers.push({ ...x.profile });
          }
          number = sell(
            x,
            bill,
            online ? "Online" : restaurant ? "Restaurant" : "POS",
            restaurant ? "รอชำระ" : pay,
            online
              ? [profile.name, profile.phone, profile.address].join(" ")
              : "",
            restaurant,
          );
          x.bills[key] = blank();
          if (restaurant) {
            x.bills[key].table = table;
            let t = x.lists.tables.find((y) => y.id === table);
            if (t) t.status = "มีลูกค้า";
          }
        },
        restaurant ? "ส่งครัวแล้ว" : "ยืนยันคำสั่งซื้อแล้ว",
      )
    ) {
      H("");
      if (online) router.push("/store/orders?q=" + number);
      else R(number);
    }
  }
  let visible = products.filter(
    (x) =>
      (category === "ทั้งหมด" || x.category === category) &&
      [x.name, x.sku, x.barcode, x.variant]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  let catalog = (
    <div className="stack">
      <div className="row">
        <label className="grow">
          <input
            placeholder="ค้นหาสินค้า / SKU / สแกนบาร์โค้ด"
            value={search}
            onChange={(e) => Q(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && visible.length === 1) {
                add(visible[0]);
                Q("");
              }
            }}
          />
        </label>
        <Select
          options={["ทั้งหมด", ...new Set(products.map((x) => x.category))]}
          value={category}
          on={C}
        />
      </div>
      <div className="catalog">
        {visible.map((p) => (
          <button
            className="card product"
            key={p.id}
            onClick={() => {
              if (online) {
                A(p);
                I(0);
              } else add(p);
            }}
          >
            <ImageBox p={p} />
            <b>
              {p.name} {p.variant}
            </b>
            <span className="link">{f(+p.price)}</span>
            <small>เหลือ {p.stock}</small>
          </button>
        ))}
      </div>
      {!visible.length && <Empty />}
    </div>
  );
  let cart = (
    <section id="cart" className="card stack">
      <h2 className="row">
        <ShoppingCart />
        ตะกร้า ({b.items.length}){" "}
        {table ? d.lists.tables.find((x) => x.id === table)?.name : ""}
      </h2>
      {!online && (
        <Select
          label="ลูกค้า"
          value={b.customer}
          options={[
            ["", "ทั่วไป"],
            ...d.lists.customers.map((x) => [x.id, x.name]),
          ]}
          on={(customer) => patch({ customer })}
        />
      )}
      {!b.items.length && <Empty />}
      {a.items.map((l) => (
        <div className="stack" key={l.id}>
          <div className="row spread">
            <b>{l.name}</b>
            {f(l.price * l.q)}
            <button className="link" onClick={() => qty(l.id, 0)}>
              ลบ
            </button>
          </div>
          <div className="row">
            <button aria-label="ลด" onClick={() => qty(l.id, l.q - 1)}>
              <Minus />
            </button>
            {l.q}
            <button aria-label="เพิ่ม" onClick={() => qty(l.id, l.q + 1)}>
              <Plus />
            </button>
            {!online && (
              <label className="w-24">
                ลดต่อรายการ
                <input
                  type="number"
                  min={0}
                  value={l.off}
                  onChange={(e) => qty(l.id, l.q, Math.max(0, +e.target.value))}
                />
              </label>
            )}
          </div>
        </div>
      ))}
      {!online && (
        <Input
          label="ส่วนลดทั้งบิล"
          type="number"
          value={b.discount}
          onChange={(e) => patch({ discount: Math.max(0, +e.target.value) })}
        />
      )}
      <Input
        label="คูปอง"
        placeholder="โค้ดส่วนลด"
        value={b.code}
        onChange={(e) => patch({ code: e.target.value })}
      />
      {b.code && !a.promo && <p>ใช้โค้ดนี้ไม่ได้</p>}
      <p>
        รวม {f(a.subtotal)} • ลด {f(a.discount)} • ภาษี {f(a.tax)}
      </p>
      <h2 className="row spread">
        สุทธิ <b>{f(a.total)}</b>
      </h2>
      {checkout && <Profile />}
      {online && !checkout ? (
        <Link className="btn primary" href="/store/checkout">
          ไปชำระเงิน
        </Link>
      ) : (
        <>
          {!restaurant && (
            <>
              <Select
                label="ชำระเงินจำลอง • ไม่มีการตัดเงินจริง"
                options={c.payments.split(",")}
                value={pay}
                on={Y}
              />
              {pay === "QR" && <QRCodeSVG value={"Demo only " + a.total} />}
              {!online && pay === "เงินสด" && (
                <>
                  <Input
                    label="รับเงิน (เว้นว่างเมื่อจ่ายพอดี)"
                    type="number"
                    value={cash}
                    onChange={(e) => H(e.target.value)}
                  />
                  <p>เงินทอน {f(cash ? Math.max(0, +cash - a.total) : 0)}</p>
                </>
              )}
            </>
          )}
          <button
            className="primary"
            disabled={
              !b.items.length || !!(cash && pay === "เงินสด" && +cash < a.total)
            }
            onClick={submit}
          >
            {restaurant ? "ส่งเข้าครัว" : "ยืนยันการขาย Demo"}
          </button>
        </>
      )}
      {key === "pos" && (
        <div className="row">
          <button
            disabled={!b.items.length}
            onClick={() =>
              save((x) => {
                x.held.push(b);
                x.bills.pos = blank();
              }, "พักบิลแล้ว")
            }
          >
            พักบิล
          </button>
          <button onClick={() => L(true)}>บิลที่พัก ({d.held.length})</button>
        </div>
      )}
    </section>
  );
  return (
    <div className="stack">
      <h1>
        {online
          ? checkout
            ? "ชำระเงิน"
            : path === "store/cart"
              ? "ตะกร้าสินค้า"
              : "สินค้าทั้งหมด"
          : restaurant
            ? "เมนูอาหาร"
            : "ขายหน้าร้าน"}
      </h1>
      {online ? (
        checkout || path === "store/cart" ? (
          cart
        ) : (
          catalog
        )
      ) : (
        <>
          <a href="#cart" className="btn mobile">
            ตะกร้า • {f(a.total)}
          </a>
          <div className="split items-start">
            {catalog}
            {cart}
          </div>
        </>
      )}
      {held && (
        <Modal title="เปิดบิล (พักบิลปัจจุบันอัตโนมัติ)" close={() => L(false)}>
          {!d.held.length && <Empty />}
          {d.held.map((x, i) => (
            <button
              key={i}
              onClick={() => {
                save((y) => {
                  if (b.items.length) y.held.push(b);
                  y.bills.pos = y.held.splice(i, 1)[0];
                });
                L(false);
              }}
            >
              #{i + 1} {f(quote(d, x).total)}
            </button>
          ))}
        </Modal>
      )}
      {receipt && (
        <Receipt
          order={d.orders.find((x) => x.id === receipt)!}
          close={() => R("")}
        />
      )}
      {detail && (
        <Modal title={detail.name} close={() => A(undefined)}>
          <div className="stack">
            {detail.image ? (
              <>
                <img
                  className="max-h-72 mx-auto"
                  src={detail.image.split("|")[photo]}
                />
                <div className="row">
                  {detail.image.split("|").map((x, i) => (
                    <button key={i} onClick={() => I(i)}>
                      {i + 1}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <ImageBox p={detail} />
            )}
            {detail.variant} {f(+detail.price)} • {detail.category} •{" "}
            {detail.sku}
            <button
              className="primary"
              onClick={() => {
                add(detail);
                A(undefined);
              }}
            >
              เพิ่มลงตะกร้า
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Profile() {
  let d = useDB();
  return (
    <div className="stack">
      {["name", "phone", "address"].map((k, i) => (
        <Input
          key={k}
          label={["ชื่อ", "เบอร์โทร", "ที่อยู่จัดส่ง"][i] + " (ข้อมูลจำลอง)"}
          value={d.profile[k] || ""}
          onChange={(e) =>
            save((x) => {
              x.profile[k] = e.target.value;
              let p = x.lists.customers.find((y) => y.id === x.profile.id);
              if (p) p[k] = e.target.value;
            })
          }
        />
      ))}
    </div>
  );
}
export function Orders({ online = false, q }: { online?: boolean; q: string }) {
  let d = useDB(),
    f = useMoney(),
    [search, Q] = useState(q),
    [date, D] = useState(""),
    [source, S] = useState("ทั้งหมด"),
    [status, T] = useState("ทั้งหมด"),
    [receipt, R] = useState(online ? q : "");
  let rows = d.orders.filter(
    (o) =>
      (!online || (o.source === "Online" && o.customer === d.profile.id)) &&
      (!date || o.date === date) &&
      (status === "ทั้งหมด" || status === o.status) &&
      (source === "ทั้งหมด" || source === o.source) &&
      o.id.toLowerCase().includes(search.toLowerCase()),
  );
  let selected = rows.find((o) => o.id === receipt);
  return (
    <section className="stack card">
      <h1>{online ? "ติดตามคำสั่งซื้อ" : "คำสั่งซื้อ"}</h1>
      <div className="row">
        <Input
          placeholder="SO-"
          value={search}
          onChange={(e) => Q(e.target.value)}
        />
        <Input value={date} type="date" onChange={(e) => D(e.target.value)} />
        {!online && (
          <Select
            value={source}
            on={S}
            options={["ทั้งหมด", "POS", "Online", "Restaurant", "Other"]}
          />
        )}
        <Select
          value={status}
          on={T}
          options={["ทั้งหมด", "สำเร็จ", "รอชำระ", "ยกเลิก", "คืนสินค้า"]}
        />
      </div>
      <Table
        heads={["บิล", "วันที่", "ช่องทาง", "ยอด", "สถานะ", "จัดส่ง / ครัว", "จัดการ"]}
        rows={rows.map((o) => [
          <button className="link" onClick={() => R(o.id)}>
            {o.id}
          </button>,
          o.date,
          o.source,
          f(o.total),
          o.status,
          !online && valid(o) && o.source === "Online" ? (
            <Select
              value={o.shipping}
              options={["รอจัดส่ง", "จัดเตรียม", "กำลังจัดส่ง", "ส่งแล้ว"]}
              on={(v) =>
                save(
                  (x) => (x.orders.find((y) => y.id === o.id)!.shipping = v),
                  "อัปเดตการจัดส่ง",
                )
              }
            />
          ) : (
            o.kitchen || o.shipping
          ),
          <div className="flex gap-2">
            <button className="link" onClick={() => R(o.id)}>
              รายละเอียด
            </button>
            {!online &&
              (valid(o) || o.status === "รอชำระ") &&
              (valid(o) ? ["ยกเลิก", "คืนสินค้า"] : ["ยกเลิก"]).map((v) => (
                <button
                  className="link"
                  key={v}
                  onClick={() => {
                    if (confirm(v + " " + o.id + " และคืนสต๊อก?"))
                      save(
                        (x) =>
                          reverse(
                            x,
                            x.orders.find((y) => y.id === o.id)!,
                            v,
                          ),
                        v,
                      );
                  }}
                >
                  {v}
                </button>
              ))}
          </div>,
        ])}
      />
      {selected && <Receipt order={selected} close={() => R("")} />}
    </section>
  );
}
export function Storefront({ path, q }: { path: string; q: string }) {
  let d = useDB(),
    c = d.config;
  if (!d.modules.includes("store"))
    return (
      <main>
        <Link href="/">ปิดร้านอยู่ • กลับ</Link>
      </main>
    );
  return (
    <main className="stack">
      <div className="row spread card">
        {c.logo && <img src={c.logo} width="45" />}
        <Link href="/store">
          <h2>{c.shop}</h2>
        </Link>
        <Link href="/store/products">สินค้า</Link>
        <Link href="/store/orders">ติดตามคำสั่งซื้อ</Link>
        <Link href="/store/profile">โปรไฟล์</Link>
        <Link className="btn primary" href="/store/cart">
          <ShoppingCart />
          {d.bills.store.items.length}
        </Link>
        <Link href="/dashboard">หลังร้าน</Link>
      </div>
      {path === "store" && (
        <section
          className="primary rounded-2xl p-10 bg-cover bg-center"
          style={
            c.cover
              ? {
                  backgroundImage:
                    "linear-gradient(#0005,#0005),url(" + c.cover + ")",
                }
              : {}
          }
        >
          <h1>{c.banner}</h1>
          {active(d).map((p) => (
            <div key={p.id}>
              {p.kind} {p.name} • {p.code} ลด {p.percent}% ถึง {p.end}
            </div>
          ))}
        </section>
      )}
      {path === "store/profile" ? (
        <section className="card stack">
          <h1>โปรไฟล์</h1>
          <Profile />
        </section>
      ) : path === "store/orders" ? (
        <Orders online q={q} />
      ) : (
        <Commerce path={path} />
      )}
      <p>
        ติดต่อ {c.phone} {c.address} {c.contact}
      </p>
    </main>
  );
}

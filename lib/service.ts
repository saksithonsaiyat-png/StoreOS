import { create } from "zustand";
import { type DB, seed, type Sale, day, type Bill, id, valid } from "./model";
const key = "storeos:1";
type State = { db?: DB; message: string };
export const useApp = create<State>(() => ({ message: "" }));
let timer: ReturnType<typeof setTimeout>;
export function toast(message: string) {
  useApp.setState({ message });
  clearTimeout(timer);
  timer = setTimeout(() => useApp.setState({ message: "" }), 3200);
}
export function load() {
  try {
    const raw = localStorage.getItem(key);
    const db = raw ? JSON.parse(raw) : seed();
    if (!raw) localStorage.setItem(key, JSON.stringify(db));
    useApp.setState({ db });
  } catch {
    toast("อ่านข้อมูลไม่ได้ กรุณาตรวจสอบ LocalStorage");
  }
}
export function save(change: (db: DB) => void, message = "") {
  try {
    let db = structuredClone(useApp.getState().db!);
    change(db);
    if (message)
      db.lists.logs.unshift({
        id: id(),
        name: message,
        date: new Date().toLocaleString(),
        staff: db.user,
      });
    localStorage.setItem(key, JSON.stringify(db));
    useApp.setState({ db });
    if (message) toast(message);
    return true;
  } catch (e) {
    toast(e instanceof DOMException ? "จัดเก็บไม่ได้ ตรวจสอบพื้นที่ว่าง" : String(e));
    return false;
  }
}
export function movement(d: DB, pid: string, delta: number, name: string) {
  let p = d.lists.products.find((x) => x.id === pid);
  if (!p || +p.stock + delta < 0 || !Number.isFinite(delta))
    throw Error("สต๊อกไม่เพียงพอ " + (p?.name || pid));
  p.stock = String(+p.stock + delta);
  d.lists.moves.unshift({
    id: id(),
    name,
    product: p.name,
    delta: String(delta),
    stock: p.stock,
    date: new Date().toLocaleString(),
  });
}
export const active = (d: DB) =>
  d.lists.promotions.filter(
    (x) =>
      x.start <= day() &&
      x.end >= day() &&
      (!+x.limit ||
        d.orders.filter(
          (o) => (valid(o) || o.status === "รอชำระ") && o.code === x.code,
        ).length < +x.limit),
  );
export function quote(d: DB, b: Bill) {
  const used: Record<string, number> = {};
  let cost = 0,
    subtotal = 0,
    discount = b.discount;
  let promo = active(d).find(
    (x) => x.code === b.code && (x.kind !== "สมาชิก" || b.customer),
  );
  let items = b.items.map((l) => {
    let p = d.lists.products.find((x) => x.id === l.id)!;
    let price = +p.price,
      amount = price * l.q;
    subtotal += amount;
    discount += Math.min(amount, l.off);
    if (promo && (!promo.product || promo.product === p.id))
      discount += (Math.max(0, amount - l.off) * +promo.percent) / 100;
    for (let [pid, q] of [
      [p.id, l.q],
      [p.ingredient, +p.qty * l.q],
    ] as [string, number][]) {
      if (pid && q) {
        used[pid] = (used[pid] || 0) + q;
        cost += +d.lists.products.find((x) => x.id === pid)!.cost * q;
      }
    }
    return {
      ...l,
      price,
      name: p.name + " " + (p.variant || ""),
      category: p.category,
    };
  });
  discount = Math.min(subtotal, discount);
  let tax = Math.round((subtotal - discount) * +d.config.tax) / 100;
  return {
    items,
    used,
    cost,
    subtotal,
    discount,
    tax,
    total: Math.round((subtotal - discount + tax) * 100) / 100,
    promo,
  };
}
export function sell(
  d: DB,
  b: Bill,
  source: string,
  pay: string,
  address = "",
  kitchen = false,
) {
  let { promo, subtotal, ...q } = quote(d, b);
  if (
    !b.items.length ||
    (b.code && !promo) ||
    !Number.isFinite(q.total) ||
    b.items.some(
      (l) => l.q < 1 || d.lists.products.find((p) => p.id === l.id)?.disabled,
    )
  )
    throw Error("ตรวจสอบสินค้าและคูปอง");
  const order: Sale = {
    ...q,
    source,
    pay,
    address,
    customer: b.customer,
    code: b.code,
    id: "SO-" + (10001 + d.orders.length),
    date: day(),
    time: new Date().toTimeString().slice(0, 5),
    staff: source === "Online" ? "" : d.user,
    status: kitchen ? "รอชำระ" : "สำเร็จ",
    table: b.table,
    kitchen: kitchen ? "กำลังเตรียม" : "",
    shipping: source === "Online" ? "รอจัดส่ง" : "รับที่ร้าน",
  };
  for (const [pid, n] of Object.entries(order.used)) {
    const p = d.lists.products.find((p) => p.id === pid);
    if (!p || p.disabled || +p.stock < n)
      throw Error("สต๊อกไม่เพียงพอ " + (p?.name || pid));
  }
  for (let [pid, n] of Object.entries(order.used))
    movement(d, pid, -n, order.id);
  d.orders.unshift(order);
  return order.id;
}
export function reverse(d: DB, o: Sale, status: string) {
  if (!valid(o) && o.status !== "รอชำระ") throw Error("ปิดบิลแล้ว");
  for (let [pid, n] of Object.entries(o.used))
    movement(d, pid, n, status + " " + o.id);
  if (
    o.table &&
    !d.orders.some(
      (a) => a.id !== o.id && a.table === o.table && a.status === "รอชำระ",
    )
  ) {
    let t = d.lists.tables.find((x) => x.id === o.table);
    if (t) t.status = "ว่าง";
  }
  o.status = status;
  o.kitchen = "";
}

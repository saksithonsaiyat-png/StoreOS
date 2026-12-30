export type Row = Record<string, string>;
export type Line = { id: string; q: number; off: number };
export type Bill = {
  items: Line[];
  customer: string;
  discount: number;
  code: string;
  table: string;
};
export type Sale = {
  id: string;
  date: string;
  time: string;
  source: string;
  staff: string;
  customer: string;
  items: (Line & { name: string; price: number; category: string })[];
  used: Record<string, number>;
  total: number;
  cost: number;
  tax: number;
  discount: number;
  pay: string;
  settlement?: { bills: string[]; amounts: number[] };
  status: string;
  kitchen: string;
  shipping: string;
  address: string;
  code: string;
  table: string;
};
export const modules = [
  "pos",
  "inventory",
  "store",
  "restaurant",
  "customers",
  "employees",
  "finance",
  "ai-assistant",
  "promotions",
  "analytics",
];
export const blank = (): Bill => ({
  items: [],
  customer: "",
  discount: 0,
  code: "",
  table: "",
});
export function day(offset = 0) {
  let d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export const id = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
export const branding = {
  brand: "StoreOS",
  shop: "Everyday Store",
  owner: "อรทัย ศรีสุข",
  branch: "สาขาหลัก",
  color: "#2563eb",
  currency: "THB",
  language: "ไทย",
  mode: "Retail Store",
  tax: "0",
  points: "100",
  payments: "เงินสด,QR,บัตรเครดิต",
  receipt: "ขอบคุณที่ใช้บริการ",
  banner: "สินค้าคัดสรรสำหรับคุณ",
};
export function seed() {
  let products: Row[] = [
    "🎧 หูฟังไร้สาย 1290 อุปกรณ์",
    "⌚ สมาร์ทวอทช์ 1990 อุปกรณ์",
    "👕 เสื้อยืดคอตตอน 390 เสื้อผ้า",
    "🥤 กาแฟเย็น 85 เครื่องดื่ม",
    "🎒 กระเป๋าสะพาย 790 แฟชั่น",
    "👟 รองเท้าผ้าใบ 950 แฟชั่น",
    "🧴 โลชั่นบำรุงผิว 350 ความงาม",
    "🥐 ครัวซองต์ 95 เบเกอรี่",
    "☕ อเมริกาโน่ 65 เครื่องดื่ม",
    "🕶️ แว่นกันแดด 490 แฟชั่น",
    "🧢 หมวกแก๊ป 290 แฟชั่น",
    "🍪 คุกกี้ 55 เบเกอรี่",
  ].map((s, i) => {
    let [icon, name, price, category] = s.split(" ");
    return {
      icon,
      name,
      price,
      category,
      id: "p" + i,
      sku: "SKU-" + (101 + i),
      barcode: String(885000 + i),
      cost: String(Math.floor(+price * 0.61)),
      stock: String(i > 8 ? i - 9 : 90 + i),
      min: "5",
      unit: "ชิ้น",
    };
  });
  let customers: Row[] = [
    "พลอย",
    "กานต์",
    "น้ำ",
    "ต้น",
    "มุก",
    "ฟ้า",
    "วิน",
    "แก้ว",
    "นนท์",
    "แพร",
    "เมย์",
    "พีท",
  ].map((name, i) => ({ id: "c" + i, name, group: i % 2 ? "VIP" : "ทั่วไป" }));
  let employees: Row[] = ["Owner", "Manager", "Cashier", "Staff"].map(
    (role, i) => ({
      id: "e" + i,
      name: i ? role : branding.owner,
      role,
      access:
        i < 2
          ? modules.join(",")
          : i === 2
            ? "pos,customers"
            : "inventory,restaurant",
    }),
  );
  let orders: Sale[] = [];
  for (let i = 59; i >= 0; i--) {
    let n =
      [36, 26, 44, 34, 28, 39, 24, 32, 19, 28, 25, 34, 17, 23][i % 14] +
      (i % 4);
    for (let j = 0; j < n; j++) {
      let p = products[(j * 5 + i) % 12],
        q = 1 + (j % 4 === 0 ? 1 : 0);
      orders.unshift({
        id: "SO-" + (10001 + orders.length),
        date: day(-i),
        time:
          String(8 + Math.floor(j / 4)).padStart(2, "0") +
          ":" +
          String((j % 4) * 15 + 5),
        source: j % 10 < 6 ? "POS" : j % 10 < 9 ? "Online" : "Other",
        staff: "e" + (j % 3),
        customer: "c" + ((i + j) % (7 + (i % 6))),
        items: [
          {
            id: p.id,
            name: p.name,
            q,
            off: 0,
            price: +p.price,
            category: p.category,
          },
        ],
        used: { [p.id]: q },
        cost: +p.cost * q,
        total: +p.price * q,
        tax: 0,
        discount: 0,
        status: "สำเร็จ",
        pay: branding.payments.split(",")[j % 3],
        shipping: "ส่งแล้ว",
        kitchen: "",
        address: "",
        table: "",
        code: "",
      });
    }
  }
  let lists: Record<string, Row[]> = {
    products,
    customers,
    employees,
    suppliers: [{ id: "s1", name: "Supply Plus" }],
    promotions: [],
    finance: [
      {
        id: "f1",
        name: "ค่าน้ำไฟ",
        amount: "1200",
        kind: "รายจ่าย",
        date: day(),
        category: "สาธารณูปโภค",
      },
    ],
    tables: Array.from({ length: 8 }, (_, i) => ({
      id: "t" + i,
      name: "T0" + (i + 1),
      status: "ว่าง",
    })),
    moves: [],
    logs: [],
  };
  return {
    lists,
    orders,
    config: { ...branding } as Row,
    modules,
    user: "e0",
    bills: { pos: blank(), store: blank() } as Record<string, Bill>,
    held: [] as Bill[],
    profile: {} as Row,
  };
}
export type DB = ReturnType<typeof seed>;
export const valid = (o: Sale) => o.status === "สำเร็จ";
export const sum = (orders: Sale[]) => orders.reduce((v, o) => v + o.total, 0);
export const money = (v: number, c = "THB") =>
  (c === "THB" ? "฿" : c === "USD" ? "$" : "€") +
  v.toLocaleString("en-US", { maximumFractionDigits: 2 });

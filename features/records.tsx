import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Input,
  Select,
  Table,
  Modal,
  ImageBox,
  Upload,
  csv,
  useDB,
  useMoney,
} from "../components/ui";
import { routes } from "../components/nav";
import { Checks } from "./settings";
import { day, id, Row, modules, sum, valid } from "../lib/model";
import { save, toast, movement } from "../lib/service";
import Papa from "papaparse";
import { z } from "zod";
const fields: Record<string, Row> = {
  products: {
    name: "ชื่อสินค้า",
    sku: "SKU",
    barcode: "Barcode",
    category: "หมวดหมู่",
    price: "ราคาขาย",
    cost: "ต้นทุน",
    stock: "คงเหลือ",
    min: "ขั้นต่ำ",
    unit: "หน่วย",
    variant: "สี / ขนาด",
    supplier: "ผู้ขาย",
    ingredient: "วัตถุดิบ",
    qty: "ปริมาณต่อหน่วย",
  },
  customers: { name: "ลูกค้า", phone: "โทรศัพท์", group: "กลุ่ม", address: "ที่อยู่" },
  suppliers: { name: "ซัพพลายเออร์", phone: "โทรศัพท์", contact: "ติดต่อ" },
  employees: { name: "พนักงาน", role: "บทบาท", phone: "โทรศัพท์" },
  finance: {
    name: "รายการ",
    date: "วันที่",
    amount: "จำนวน",
    kind: "ประเภท",
    category: "หมวดหมู่",
  },
  promotions: {
    name: "โปรโมชัน",
    code: "โค้ด",
    percent: "ส่วนลด %",
    start: "เริ่ม",
    end: "สิ้นสุด",
    limit: "จำกัดครั้ง (0 ไม่จำกัด)",
    kind: "ประเภท",
    product: "สินค้า",
  },
  tables: { name: "โต๊ะ", status: "สถานะ", zone: "โซน" },
};
const product = z.object({
  name: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  price: z.coerce.number().nonnegative(),
  cost: z.coerce.number().nonnegative(),
  stock: z.coerce.number().int().nonnegative(),
  min: z.coerce.number().nonnegative(),
});
export function Records({ path, q = "" }: { path: string; q?: string }) {
  let d = useDB(),
    f = useMoney(),
    t = path === "inventory" ? "products" : path,
    labels = fields[t],
    products = t === "products",
    list = d.lists[t],
    title = routes.find((x) => x[0] === path)?.[1] || "โต๊ะ";
  let [edit, A] = useState<Row>(),
    [search, Q] = useState(q),
    [filter, F] = useState(""),
    [sort, S] = useState("name"),
    [profile, P] = useState<Row>(),
    [error, H] = useState("");
  let choices: Record<string, (string | string[])[]> = {
    role: ["Manager", "Cashier", "Staff"],
    status: ["ว่าง", "มีลูกค้า", "จอง", "ทำความสะอาด"],
    kind:
      t === "finance" ? ["รายจ่าย", "รายรับ"] : ["ส่วนลด", "Flash Sale", "สมาชิก"],
    supplier: [["", "—"], ...d.lists.suppliers.map((x) => [x.id, x.name])],
    product: [["", "ทั้งหมด"], ...d.lists.products.map((x) => [x.id, x.name])],
    ingredient: [
      ["", "—"],
      ...d.lists.products
        .filter((x) => x.id !== edit?.id)
        .map((x) => [x.id, x.name]),
    ],
  };
  let rows = list
    .filter(
      (x) =>
        Object.keys(labels).some((k) =>
          x[k]?.toLowerCase().includes(search.toLowerCase()),
        ) &&
        (!filter ||
          (filter === "ใกล้หมด"
            ? +x.stock <= +x.min
            : filter === "หมด"
              ? +x.stock === 0
              : Object.values(x).includes(filter))),
    )
    .sort((a, b) =>
      (a[sort] || "").localeCompare(b[sort] || "", "th", { numeric: true }),
    );
  function persist(items: Row[]) {
    let ok = save((db) => {
      let arr = db.lists[t];
      for (let x of items) {
        let i = arr.findIndex((y) => y.id === x.id);
        if (
          !x.name?.trim() ||
          (products &&
            (!product.safeParse(x).success ||
              arr.some(
                (y) =>
                  y.id !== x.id &&
                  (y.sku === x.sku || (x.barcode && x.barcode === y.barcode)),
              ) ||
              (x.ingredient &&
                (!(+x.qty > 0) ||
                  !Number.isFinite(+x.qty) ||
                  !arr.some((y) => y.id === x.ingredient && y.id !== x.id)))))
        )
          throw Error("ตรวจสอบช่องบังคับ SKU และบาร์โค้ดซ้ำ หรือสูตร");
        if (
          t === "promotions" &&
          (!x.code ||
            +x.percent > 100 ||
            !(+x.percent > 0) ||
            x.start > x.end ||
            arr.some((y) => y.id !== x.id && y.code === x.code))
        )
          throw Error("ตรวจสอบรหัส ส่วนลด และวันที่");
        if (products && +x.stock !== +(arr[i]?.stock || 0))
          db.lists.moves.unshift({
            id: id(),
            name: "ปรับสต๊อก",
            product: x.name,
            delta: String(+x.stock - +(arr[i]?.stock || 0)),
            stock: x.stock,
            date: new Date().toLocaleString(),
          });
        if (i < 0) arr.push(x);
        else arr[i] = x;
      }
    }, "บันทึก" + title);
    if (ok) A(undefined);
    else H("ตรวจสอบข้อมูลและรหัสซ้ำ");
  }
  let keys = Object.keys(labels),
    history = d.orders.filter((o) => valid(o) && o.customer === profile?.id),
    total = sum(history);
  return (
    <div className="stack">
      <div className="row spread">
        <h1>{title}</h1>
        <button
          className="primary"
          onClick={() => {
            H("");
            A({
              id: id(),
              date: day(),
              start: day(),
              end: day(7),
              kind: String(choices.kind[0]),
              role: "Staff",
              status: "ว่าง",
              cost: "0",
              stock: "0",
              min: "5",
              limit: "0",
              unit: "ชิ้น",
            });
          }}
        >
          <Plus />
          เพิ่มรายการ
        </button>
      </div>
      <section className="card stack">
        <div className="row">
          <Input
            placeholder="ค้นหา..."
            value={search}
            onChange={(e) => Q(e.target.value)}
          />
          <Select
            options={[
              "ทั้งหมด",
              ...new Set(
                list
                  .map((x) => x.category || x.group || x.role || x.status)
                  .filter(Boolean),
              ),
              ...(products ? ["ใกล้หมด", "หมด"] : []),
            ]}
            value={filter || "ทั้งหมด"}
            on={(x) => F(x === "ทั้งหมด" ? "" : x)}
          />
          <Select
            value={sort}
            options={keys.map((k) => [k, "เรียงตาม " + labels[k]])}
            on={S}
          />
          <button
            onClick={() =>
              csv(
                rows.map((x) =>
                  Object.fromEntries(keys.map((k) => [k, x[k] || ""])),
                ),
              )
            }
          >
            CSV ↓
          </button>
          {products && (
            <label className="btn">
              นำเข้า CSV
              <input
                className="hidden"
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  let file = e.target.files?.[0];
                  if (!file) return;
                  let r = Papa.parse<Row>(await file.text(), {
                    header: true,
                    skipEmptyLines: true,
                  });
                  if (r.errors.length || !r.data.length)
                    return toast("CSV ไม่ถูกต้อง");
                  persist(
                    r.data.map((x) => ({
                      ...Object.fromEntries(keys.map((k) => [k, x[k] || ""])),
                      id: id(),
                    })),
                  );
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        <Table
          heads={[
            ...keys
              .filter(
                (k) =>
                  !products ||
                  ["name", "sku", "price", "stock", "category"].includes(k),
              )
              .map((k) => labels[k]),
            "จัดการ",
          ]}
          rows={rows.map((x) => [
            ...keys
              .filter(
                (k) =>
                  !products ||
                  ["name", "sku", "price", "stock", "category"].includes(k),
              )
              .map((k) =>
                k === "name" ? (
                  <div className="row">
                    {products && <ImageBox p={x} />}
                    {x.name} {x.variant}
                    {x.disabled ? " (ปิด)" : ""}
                  </div>
                ) : k === "stock" ? (
                  <span className={+x.stock <= +x.min ? "text-orange-500" : ""}>
                    {x.stock} {x.unit}
                  </span>
                ) : k === "product" ? (
                  d.lists.products.find((p) => p.id === x.product)?.name ||
                  "ทั้งหมด"
                ) : (
                  x[k]
                ),
              ),
            <div className="flex gap-3">
              {t === "customers" && (
                <button className="link" onClick={() => P(x)}>
                  ประวัติ
                </button>
              )}
              {products && (
                <button
                  className="link"
                  onClick={() => {
                    let n = Number(prompt("จำนวนรับเข้า"));
                    if (Number.isInteger(n) && n > 0)
                      save((db) => movement(db, x.id, n, "รับเข้า"), "รับสินค้าแล้ว");
                  }}
                >
                  รับเข้า
                </button>
              )}
              <button
                className="link"
                onClick={() => {
                  H("");
                  A(x);
                }}
              >
                แก้ไข
              </button>
              {x.id !== "e0" && x.id !== d.user && (
                <button
                  className="link"
                  onClick={() => {
                    if (confirm("ยืนยันการเปลี่ยนแปลง?"))
                      save((db) => {
                        let a = db.lists[t],
                          i = a.findIndex((y) => y.id === x.id);
                        if (products || t === "employees")
                          a[i].disabled = x.disabled ? "" : "1";
                        else a.splice(i, 1);
                      }, "อัปเดต" + title);
                  }}
                >
                  {products || t === "employees"
                    ? x.disabled
                      ? "เปิด"
                      : "ปิด"
                    : "ลบ"}
                </button>
              )}
            </div>,
          ])}
        />
      </section>
      {(path === "inventory" || t === "employees") && (
        <section className="card stack">
          <h2>ประวัติกิจกรรม</h2>
          <Table
            heads={
              products
                ? ["เวลา", "สินค้า", "รายการ", "เปลี่ยน", "เหลือ"]
                : ["เวลา", "ผู้ใช้", "รายการ"]
            }
            rows={
              products
                ? d.lists.moves.map((x) => [
                    x.date,
                    x.product,
                    x.name,
                    x.delta,
                    x.stock,
                  ])
                : d.lists.logs.map((x) => [
                    x.date,
                    list.find((y) => y.id === x.staff)?.name,
                    x.name,
                  ])
            }
          />
        </section>
      )}
      {profile && (
        <Modal title={profile.name} close={() => P(undefined)}>
          <p>
            {profile.phone} {profile.address}
          </p>
          <h2>
            {f(total)} • {Math.floor(total / +d.config.points)} แต้ม •{" "}
            {total >= 10000 ? "Gold" : "Silver"}{" "}
            {history.length >= 3 ? "ลูกค้าประจำ" : ""}
          </h2>
          <Table
            heads={["วันที่", "บิล", "ยอด"]}
            rows={history.map((o) => [o.date, o.id, f(o.total)])}
          />
        </Modal>
      )}
      {edit && (
        <Modal title={title} close={() => A(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              persist([edit]);
            }}
          >
            {products && (
              <>
                <ImageBox p={edit} />
                <Upload
                  on={(s) =>
                    A({ ...edit, image: edit.image ? edit.image + "|" + s : s })
                  }
                />
                {edit.image && (
                  <button
                    type="button"
                    onClick={() => A({ ...edit, image: "" })}
                  >
                    ล้างรูป
                  </button>
                )}
              </>
            )}
            <div className="grid2">
              {keys.map((k) => {
                let on = (v: string) => A({ ...edit, [k]: v }),
                  value = edit[k] || "",
                  label = labels[k];
                return k === "role" && edit.id === "e0" ? null : choices[k] ? (
                  <Select
                    key={k}
                    {...{ on, value, label }}
                    options={choices[k]}
                  />
                ) : (
                  <Input
                    key={k}
                    {...{ value, label }}
                    type={
                      ["date", "start", "end"].includes(k)
                        ? "date"
                        : [
                              "price",
                              "cost",
                              "stock",
                              "min",
                              "percent",
                              "limit",
                              "amount",
                              "qty",
                            ].includes(k)
                          ? "number"
                          : "text"
                    }
                    step={["price", "cost", "amount"].includes(k) ? ".01" : "1"}
                    min="0"
                    required={[
                      "name",
                      "price",
                      "stock",
                      "sku",
                      "code",
                      "percent",
                      "date",
                      "start",
                      "end",
                      "amount",
                      "category",
                    ].includes(k)}
                    onChange={(e) => on(e.target.value)}
                  />
                );
              })}
            </div>
            {t === "employees" && edit.id !== "e0" && (
              <Checks
                options={modules}
                values={edit.access?.split(",") || []}
                on={(v) => A({ ...edit, access: v.join(",") })}
              />
            )}
            <p>{error}</p>
            <button className="primary">บันทึก</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

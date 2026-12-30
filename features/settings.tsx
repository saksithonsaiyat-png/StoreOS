import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useDB, Input, Select, Upload } from "../components/ui";
import { modules, seed, Row } from "../lib/model";
import { routes, Brand } from "../components/nav";
import { save, toast } from "../lib/service";
export function Checks({
  options,
  values,
  on,
}: {
  options: string[];
  values: string[];
  on: (v: string[]) => void;
}) {
  return (
    <div className="grid2">
      {options.map((k) => (
        <label key={k} className="row">
          <input
            type="checkbox"
            checked={values.includes(k)}
            onChange={(e) =>
              on(
                e.target.checked
                  ? [...values, k]
                  : values.filter((x) => x !== k),
              )
            }
          />
          {routes.find((x) => x[0] === k)?.[1] || k}
        </label>
      ))}
    </div>
  );
}
export function Settings({ wizard }: { wizard: boolean }) {
  let d = useDB(),
    [c, C] = useState(d.config),
    [mods, M] = useState(d.modules),
    [step, S] = useState(wizard ? 1 : 0),
    r = useRouter();
  function update(k: string, v: string) {
    C({ ...c, [k]: v });
  }
  function fields(labels: Row) {
    return (
      <div className="grid2">
        {Object.entries(labels).map(([k, v]) => (
          <Input
            key={k}
            label={v}
            value={c[k] || ""}
            type={
              k === "color"
                ? "color"
                : ["tax", "points"].includes(k)
                  ? "number"
                  : "text"
            }
            min="0"
            onChange={(e) => update(k, e.target.value)}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="stack max-w-3xl mx-auto">
      <h1>{wizard ? "ตั้งค่าธุรกิจ " + step + "/4" : "ตั้งค่าระบบ"}</h1>
      {(!step || step === 1) && (
        <section className="card stack">
          <h2>ข้อมูลร้านค้า</h2>
          {fields({
            shop: "ชื่อร้าน",
            owner: "เจ้าของ",
            phone: "เบอร์โทร",
            address: "ที่อยู่",
            contact: "ติดต่อ",
            branch: "สาขา",
          })}
        </section>
      )}
      {(!step || step === 2) && (
        <section className="card stack">
          <Select
            label="ประเภทธุรกิจ • เปลี่ยนแล้วจะเลือกโมดูลแนะนำ"
            options={[
              "Retail Store",
              "Restaurant",
              "Cafe",
              "Online Store",
              "Clothing Store",
              "Wholesale",
              "Other Business",
            ]}
            value={c.mode}
            on={(v) => {
              update("mode", v);
              M(
                modules.filter((k) =>
                  k === "restaurant"
                    ? ["Restaurant", "Cafe"].includes(v)
                    : k === "store"
                      ? v === "Online Store"
                      : true,
                ),
              );
            }}
          />
        </section>
      )}
      {(!step || step === 3) && (
        <section className="card stack">
          <h2>โมดูลที่ใช้งาน</h2>
          <Checks options={modules} values={mods} on={M} />
        </section>
      )}
      {(!step || step === 4) && (
        <section className="card stack">
          <h2>แบรนด์และการขาย</h2>โลโก้
          <Upload on={(v) => update("logo", v)} />
          {c.logo && <img width="80" src={c.logo} />}
          {fields({
            brand: "ชื่อระบบ",
            color: "สีหลัก",
            banner: "ข้อความแบนเนอร์",
            receipt: "ท้ายใบเสร็จ",
            tax: "ภาษีเพิ่ม (%)",
            points: "ยอดต่อ 1 แต้ม",
          })}
          ภาพแบนเนอร์
          <Upload on={(v) => update("cover", v)} />
          <Select
            label="ภาษาเมนู"
            options={["ไทย", "English"]}
            value={c.language}
            on={(v) => update("language", v)}
          />
          <Select
            label="สกุลเงิน (เปลี่ยนเฉพาะหน่วย)"
            options={["THB", "USD", "EUR"]}
            value={c.currency}
            on={(v) => update("currency", v)}
          />
          <Checks
            options={["เงินสด", "QR", "บัตรเครดิต"]}
            values={c.payments.split(",").filter(Boolean)}
            on={(v) => update("payments", v.join(","))}
          />
          {["dark", "silent"].map((k) => (
            <label key={k} className="row">
              <input
                type="checkbox"
                checked={!!c[k]}
                onChange={(e) => update(k, e.target.checked ? "1" : "")}
              />
              {k === "dark" ? "ธีมมืด" : "ปิดแจ้งเตือน"}
            </label>
          ))}
        </section>
      )}
      <div className="row">
        {step > 1 && <button onClick={() => S(step - 1)}>ย้อนกลับ</button>}
        <button
          className="primary"
          onClick={() => {
            if (
              !z
                .object({
                  shop: z.string().trim().min(1),
                  owner: z.string().trim().min(1),
                  brand: z.string().trim().min(1),
                  tax: z.coerce.number().min(0).max(100),
                  points: z.coerce.number().positive(),
                  payments: z.string().min(1),
                })
                .safeParse(c).success
            )
              return toast("ตรวจสอบชื่อร้าน เจ้าของ แบรนด์ ภาษี แต้ม และวิธีชำระ");
            if (step && step < 4) return S(step + 1);
            if (
              save((x) => {
                x.config = c;
                x.modules = mods;
                x.lists.employees[0].name = c.owner;
              }, "บันทึกการตั้งค่าแล้ว")
            )
              r.push("/dashboard");
          }}
        >
          {step && step < 4 ? "ถัดไป" : "บันทึก"}
        </button>
        {!step && (
          <button
            onClick={() => {
              if (confirm("ลบข้อมูลทั้งหมดแล้วคืนค่าเริ่มต้น?")) {
                save((x) => Object.assign(x, seed()));
                location.reload();
              }
            }}
          >
            คืนค่าข้อมูล Demo
          </button>
        )}
      </div>
    </div>
  );
}
export function Auth({ path }: { path: string }) {
  let d = useDB(),
    r = useRouter(),
    {
      register,
      handleSubmit,
      formState: { errors },
    } = useForm<{ user: string; password: string }>(),
    login = path === "login",
    forgot = path === "forgot-password";
  return (
    <main className="max-w-md">
      <form
        className="card stack mt-12"
        onSubmit={handleSubmit((v) => {
          if (
            login &&
            v.password !==
              (d.lists.employees.find((x) => x.id === v.user)?.pin || "1234")
          )
            return toast("รหัส Demo ไม่ถูกต้อง");
          if (!forgot)
            save(
              (x) => {
                if (login) x.user = v.user;
                else
                  x.lists.employees.find((y) => y.id === v.user)!.pin =
                    v.password;
              },
              login ? "เข้าสู่ระบบ" : "เปลี่ยนรหัสแล้ว",
            );
          r.push(login ? "/dashboard" : forgot ? "/reset-password" : "/login");
        })}
      >
        <Brand />
        <h1>{login ? "เข้าสู่ระบบ" : forgot ? "ลืมรหัสผ่าน" : "ตั้งรหัสใหม่"}</h1>
        <p>Demo เท่านั้น • รหัสเริ่มต้น 1234 • ไม่มีการยืนยันตัวตนหรือส่งอีเมล ห้ามใช้รหัสจริง</p>
        <select {...register("user")}>
          {d.lists.employees
            .filter((x) => !x.disabled)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.role})
              </option>
            ))}
        </select>
        {!forgot && (
          <input
            type="password"
            placeholder="รหัส Demo"
            {...register("password", { required: true, minLength: 4 })}
          />
        )}
        {errors.password && "กรอกอย่างน้อย 4 ตัวอักษร"}
        <button className="primary">ดำเนินการต่อ</button>
        <Link href={login ? "/forgot-password" : "/login"}>
          {login ? "ลืมรหัสผ่าน" : "เข้าสู่ระบบ"}
        </Link>
      </form>
    </main>
  );
}

import {
  Layers,
  LayoutDashboard,
  ShoppingCart,
  Package,
  Warehouse,
  Truck,
  ShoppingBag,
  Store,
  Utensils,
  Users,
  Wallet,
  Contact,
  Tags,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  Search,
  Moon,
  Sun,
  Bell,
  ChevronDown,
  PanelLeft,
  Menu,
  ChevronRight,
  LogOut,
  LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, ReactNode } from "react";
import { useDB, Modal, Input } from "./ui";
import { save } from "../lib/service";
import { Row } from "../lib/model";
export const routes: [string, string, LucideIcon, string][] = [
  ["dashboard", "แดชบอร์ด", LayoutDashboard, "Dashboard"],
  ["pos", "ขายหน้าร้าน", ShoppingCart, "Point of sale"],
  ["orders", "คำสั่งซื้อ", ShoppingBag, "Orders"],
  ["products", "สินค้า", Package, "Products"],
  ["inventory", "คลังสินค้า", Warehouse, "Inventory"],
  ["suppliers", "ซัพพลายเออร์", Truck, "Suppliers"],
  ["store", "ร้านค้าออนไลน์", Store, "Online store"],
  ["restaurant", "ร้านอาหาร", Utensils, "Restaurant"],
  ["customers", "ลูกค้า", Users, "Customers"],
  ["promotions", "โปรโมชัน", Tags, "Promotions"],
  ["finance", "การเงิน", Wallet, "Finance"],
  ["analytics", "รายงาน", ChartNoAxesCombined, "Reports"],
  ["employees", "พนักงาน", Contact, "Employees"],
  ["ai-assistant", "ผู้ช่วย AI", Sparkles, "AI Assistant"],
  ["settings", "ตั้งค่า", Settings, "Settings"],
];
export function allowed(path: string, user: Row, mods: string[]): boolean {
  let key = path.split("/")[0];
  if (!user || user.disabled) return false;
  if (["dashboard", "setup", "settings"].includes(key))
    return key === "dashboard" || user.role === "Owner";
  if (["products", "suppliers"].includes(key)) key = "inventory";
  if (key === "orders")
    return ["pos", "store", "restaurant"].some((k) => allowed(k, user, mods));
  return (
    mods.includes(key) &&
    (user.role === "Owner" || user.access?.split(",").includes(key))
  );
}
export function Brand() {
  let { config: c } = useDB();
  return (
    <Link href="/dashboard" className="brand row">
      {c.logo ? (
        <img width="35" src={c.logo} />
      ) : (
        <span className="primary icon">
          <Layers />
        </span>
      )}
      <b>
        {c.brand === "StoreOS" ? (
          <>
            Store<span style={{ color: "var(--blue)" }}>OS</span>
          </>
        ) : (
          c.brand
        )}
      </b>
    </Link>
  );
}
export function Shell({
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  let d = useDB(),
    c = d.config,
    u = d.lists.employees.find((x) => x.id === d.user)!,
    en = c.language === "English";
  let [mini, M] = useState(false),
    [drawer, D] = useState(false),
    [pop, P] = useState(""),
    [q, Q] = useState("");
  let low = d.lists.products.filter((x) => !x.disabled && +x.stock <= +x.min);
  let links = routes.filter(([k]) => allowed(k, u, d.modules));
  useEffect(() => {
    D(false);
    P("");
  }, [path]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        P("search");
      }
      if (e.key === "Escape") {
        P("");
        D(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  let name = (k: string) => {
    let r = routes.find((x) => x[0] === k);
    return r?.[en ? 3 : 1] || "ตั้งค่าธุรกิจ";
  };
  return (
    <div className={mini ? "mini" : ""}>
      {drawer && <div className="veil" onClick={() => D(false)} />}
      <aside className={drawer ? "open" : ""}>
        <Brand />
        <div className="branch row">
          <span className="icon">
            <Store />
          </span>
          <div>
            <b>{c.shop}</b>
            <p>{c.branch}</p>
          </div>
        </div>
        <nav>
          {links.map(([k, t, I], i) => (
            <div key={k}>
              {(i === 0 || k === "products" || k === "finance") && (
                <small>
                  {i === 0
                    ? en
                      ? "Overview"
                      : "เมนูหลัก"
                    : k === "products"
                      ? en
                        ? "Manage"
                        : "การจัดการ"
                      : en
                        ? "Business"
                        : "ธุรกิจ"}
                </small>
              )}
              <Link
                onClick={() => D(false)}
                title={name(k)}
                href={"/" + k}
                className={path.split("/")[0] === k ? "selected" : ""}
              >
                <I />
                <span>{name(k)}</span>
                {k === "inventory" && low.length > 0 && <em>{low.length}</em>}
              </Link>
            </div>
          ))}
        </nav>
      </aside>
      <div className="body">
        <header className="row">
          <button
            aria-label="ย่อเมนู"
            className="ghost desktop"
            onClick={() => M(!mini)}
          >
            <PanelLeft />
          </button>
          <button
            aria-label="เปิดเมนู"
            className="ghost mobile"
            onClick={() => D(true)}
          >
            <Menu />
          </button>
          <div className="row crumb">
            <LayoutDashboard />
            <ChevronRight />
            {name(path.split("/")[0])}
          </div>
          <button
            aria-label="ค้นหา"
            className="search"
            onClick={() => P("search")}
          >
            <Search />
            <span>{en ? "Search" : "ค้นหาสินค้า, คำสั่งซื้อ..."}</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="ghost"
            aria-label="ธีม"
            onClick={() => save((x) => (x.config.dark = c.dark ? "" : "1"))}
          >
            {c.dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="ghost relative"
            aria-label="แจ้งเตือน"
            onClick={() => P("alerts")}
          >
            <Bell />
            {!c.silent && !!low.length && <i className="dot" />}
          </button>
          <button className="ghost profile" onClick={() => P("profile")}>
            <span className="avatar">{u.name[0]}</span>
            <div className="text-left">
              {u.name}
              <p>{u.role}</p>
            </div>
            <ChevronDown />
          </button>
        </header>
        <main>{children}</main>
      </div>
      <footer>
        {links.slice(0, 4).map(([k, t, I]) => (
          <Link href={"/" + k} key={k}>
            <I />
            {name(k)}
          </Link>
        ))}
        <button className="ghost" onClick={() => D(true)}>
          <Menu />
          เมนู
        </button>
      </footer>
      {pop && (
        <Modal
          title={
            pop === "profile"
              ? u.name
              : pop === "alerts"
                ? "การแจ้งเตือน"
                : "ค้นหา"
          }
          close={() => P("")}
        >
          <div
            className="stack"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) P("");
            }}
          >
            {pop === "profile" ? (
              <>
                {u.role === "Owner" && (
                  <>
                    <Link href="/setup">ตั้งค่าธุรกิจ</Link>
                    <Link href="/settings">ตั้งค่าระบบ</Link>
                  </>
                )}
                <Link
                  href="/login"
                  onClick={() => save((d) => (d.user = ""))}
                  className="row"
                >
                  <LogOut />
                  ออกจากระบบ Demo
                </Link>
              </>
            ) : pop === "alerts" ? (
              c.silent || !low.length ? (
                "ไม่มีการแจ้งเตือน"
              ) : (
                low.map((p) => (
                  <Link key={p.id} href="/inventory">
                    {p.name} เหลือ {p.stock}
                  </Link>
                ))
              )
            ) : (
              <>
                <Input
                  autoFocus
                  placeholder="สินค้า / SKU / SO- / เมนู"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
                {[
                  ...links.map(([k]) => [name(k), k]),
                  ...d.lists.products.map((x) => [
                    x.name + " " + x.sku,
                    "products?q=" + encodeURIComponent(x.sku),
                  ]),
                  ...d.orders.map((o) => [o.id, "orders?q=" + o.id]),
                ]
                  .filter(([t]) => t.toLowerCase().includes(q.toLowerCase()))
                  .slice(0, 12)
                  .map(([t, k]) => (
                    <Link key={k} href={"/" + k}>
                      {t}
                    </Link>
                  ))}
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

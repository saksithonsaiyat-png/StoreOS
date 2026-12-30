"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { motion } from "motion/react";
import { Shell, allowed } from "../../components/nav";
import { useApp, load } from "../../lib/service";
import { Settings, Auth } from "../../features/settings";
import { Dashboard } from "../../features/dashboard";
import Link from "next/link";
import { Records } from "../../features/records";
import { Commerce, Orders, Storefront } from "../../features/commerce";
import { Restaurant, Finance, Assistant } from "../../features/business";
function Router() {
  let path = usePathname().slice(1) || "dashboard",
    q = useSearchParams().get("q") || "",
    { db: d, message } = useApp();
  useEffect(() => {
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);
  if (!d)
    return (
      <main className="animate-pulse">
        <div className="card h-60">{message || "กำลังโหลด..."}</div>
      </main>
    );
  let c = d.config,
    u = d.lists.employees.find((x) => x.id === d.user);
  let page = path.startsWith("restaurant") ? (
    <Restaurant path={path} q={q} />
  ) : path === "finance" ? (
    <Finance />
  ) : path === "ai-assistant" ? (
    <Assistant />
  ) : path === "orders" ? (
    <Orders q={q} />
  ) : [
      "products",
      "inventory",
      "employees",
      "finance",
      "promotions",
      "customers",
      "suppliers",
    ].includes(path) ? (
    <Records path={path} q={q} />
  ) : path === "pos" ? (
    <Commerce path={path} />
  ) : path === "dashboard" || path === "analytics" ? (
    <Dashboard reports={path === "analytics"} />
  ) : path === "settings" || path === "setup" ? (
    <Settings wizard={path === "setup"} />
  ) : (
    <Link href="/">กลับหน้าแรก</Link>
  );
  return (
    <div
      className={"app " + (c.dark ? "dark" : "")}
      style={{ "--blue": c.color } as React.CSSProperties}
    >
      <title>{c.brand}</title>
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
      {path.split("/")[0] === "store" ? (
        <Storefront path={path} q={q} />
      ) : ["login", "forgot-password", "reset-password"].includes(path) ||
        !u ? (
        <Auth path={u || path.includes("password") ? path : "login"} />
      ) : (
        <Shell path={path}>
          <motion.div
            key={path + q}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {allowed(path, u, d.modules) ? (
              page
            ) : (
              <Link href="/">ไม่มีสิทธิ์หรือปิดโมดูลอยู่ • กลับหน้าหลัก</Link>
            )}
          </motion.div>
        </Shell>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Router />
    </Suspense>
  );
}

import { useState, useEffect, useRef, ReactNode } from "react";
import { X, Inbox, ChevronLeft, ChevronRight } from "lucide-react";
import { useApp, toast } from "../lib/service";
import { money, Row } from "../lib/model";
import Papa from "papaparse";
export function useDB() {
  return useApp((x) => x.db)!;
}
export function useMoney() {
  let c = useDB().config.currency;
  return (n: number) => money(n, c);
}
export function Input({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function Select({
  options,
  value,
  on,
  label,
}: {
  options: (string | string[])[];
  value: string;
  on: (s: string) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => on(e.target.value)}>
        {options.map((x) => {
          let [k, v] = typeof x === "string" ? [x, x] : x;
          return (
            <option key={k} value={k}>
              {v}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  let message = useApp((x) => x.message);
  let ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row spread mb-4">
        <h2>{title}</h2>
        <button aria-label="ปิด" onClick={close}>
          <X />
        </button>
      </div>
      {message && <p>{message}</p>}
      {children}
    </dialog>
  );
}
export function Empty() {
  return (
    <center className="p-8">
      <Inbox className="mb-2" />
      ไม่มีข้อมูล
    </center>
  );
}
export function Table({
  heads,
  rows,
  printable = false,
}: {
  heads: string[];
  rows: ReactNode[][];
  printable?: boolean;
}) {
  let [page, set] = useState(0),
    last = Math.max(0, Math.ceil(rows.length / 10) - 1),
    p = Math.min(page, last);
  return !rows.length ? (
    <Empty />
  ) : (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(printable ? rows : rows.slice(p * 10, p * 10 + 10)).map(
              (r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>{v}</td>
                  ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      {!!last && !printable && (
        <div className="row justify-end mt-3">
          <button disabled={!p} onClick={() => set(p - 1)}>
            <ChevronLeft />
          </button>
          {p + 1} / {last + 1}
          <button disabled={p === last} onClick={() => set(p + 1)}>
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}
export function csv(rows: object[]) {
  if (!rows.length) return toast("ไม่มีข้อมูล");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", Papa.unparse(rows, { escapeFormulae: true })], {
      type: "text/csv;charset=utf-8",
    }),
  );
  a.download = "StoreOS.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function ImageBox({ p }: { p: Row }) {
  return (
    <span className="thumb">
      {p.image ? (
        <img alt={p.name} src={p.image.split("|")[0]} />
      ) : (
        p.icon || "📦"
      )}
    </span>
  );
}
export function Upload({ on }: { on: (s: string) => void }) {
  return (
    <input
      type="file"
      accept="image/*"
      onChange={(e) => {
        let f = e.target.files?.[0];
        if (!f) return;
        if (f.size > 400000) return toast("สูงสุด 400 KB");
        let r = new FileReader();
        r.onload = () => on(String(r.result));
        r.readAsDataURL(f);
      }}
    />
  );
}

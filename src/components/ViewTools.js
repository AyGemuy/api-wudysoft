import { useEffect, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import Pagination from "@/components/Pagination";

/** Pilihan grid/list yang diingat per halaman. */
export function useView(key, initial = "grid") {
  const [view, setView] = useState(initial);
  useEffect(() => {
    try {
      const v = localStorage.getItem(`wd_view_${key}`);
      if (v === "grid" || v === "list") setView(v);
    } catch {}
  }, [key]);
  const pick = (v) => {
    setView(v);
    try {
      localStorage.setItem(`wd_view_${key}`, v);
    } catch {}
  };
  return [view, pick];
}

export function ViewToggle({ view, onView }) {
  return (
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", margin: "8px 0" }}>
      {[
        ["grid", LayoutGrid, "Grid"],
        ["list", List, "List"],
      ].map(([v, Icon, label]) => (
        <button
          key={v}
          type="button"
          className={view === v ? "btn primary" : "btn"}
          aria-pressed={view === v}
          onClick={() => onView(v)}
        >
          <Icon size={14} /> {label}
        </button>
      ))}
    </div>
  );
}

/** Pagination di sisi klien untuk data yang sudah dimuat semua. */
export function usePaged(items, label) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(6);
  const pages = Math.max(1, Math.ceil(items.length / limit));
  const now = Math.min(page, pages);
  return {
    shown: items.slice((now - 1) * limit, now * limit),
    pager: (
      <Pagination
        page={now}
        pages={pages}
        total={items.length}
        limit={limit}
        label={label}
        onPage={setPage}
        onLimit={(n) => {
          setLimit(n);
          setPage(1);
        }}
      />
    ),
  };
}

"use client";

import { Children, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";

// Long lists show this many rows at first; "Load more" adds the same amount again.
export const PAGE_SIZES = [20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

// The chosen size is kept on this device, so every list opens with it.
const STORAGE_KEY = "jwc.pageSize";
const EVENT = "jwc-page-size";

function readSize(): PageSize {
  const value = Number(window.localStorage.getItem(STORAGE_KEY));
  return (PAGE_SIZES as readonly number[]).includes(value) ? (value as PageSize) : PAGE_SIZES[0];
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/**
 * How many rows of a list to show. Goes back to one page whenever `resetKey` changes
 * (new filters, sort or search), and when the page size is changed.
 */
export function usePaging(resetKey: string) {
  const size = useSyncExternalStore(subscribe, readSize, () => PAGE_SIZES[0]);
  const [pages, setPages] = useState({ key: resetKey, size, count: 1 });
  const current = pages.key === resetKey && pages.size === size ? pages : { key: resetKey, size, count: 1 };
  if (current !== pages) setPages(current);

  return {
    size,
    limit: size * current.count,
    setSize: (next: PageSize) => {
      window.localStorage.setItem(STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(EVENT));
    },
    more: () => setPages({ ...current, count: current.count + 1 }),
  };
}

export function PageSizeSelect({ size, onChange }: { size: PageSize; onChange: (size: PageSize) => void }) {
  const t = useTranslations("Paging");
  return (
    <label className="inline-flex h-8 shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#3d3f3a]">
      {t("show")}
      <select
        value={size}
        onChange={(e) => onChange(Number(e.target.value) as PageSize)}
        className="h-8 rounded-full border border-black/70 bg-white pl-3 pr-2 text-[13px] font-semibold text-black"
      >
        {PAGE_SIZES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      {t("perPage")}
    </label>
  );
}

export function LoadMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  const t = useTranslations("Paging");
  if (total === 0) return null;
  return (
    <div className="flex flex-col items-center gap-2 pt-2">
      <span className="text-sm text-[#3d3f3a]">{t("showing", { shown: Math.min(shown, total), total })}</span>
      {shown < total && (
        <button
          type="button"
          onClick={onMore}
          className="inline-flex h-10 items-center rounded-full border border-black bg-white px-5 text-sm font-semibold hover:bg-black/5"
        >
          {t("loadMore")}
        </button>
      )}
    </div>
  );
}

/** The size picker on its own, for a spot away from the list (the list follows the same setting). */
export function PageSizePicker() {
  const { size, setSize } = usePaging("");
  return <PageSizeSelect size={size} onChange={setSize} />;
}

/** Size picker above a list, the first rows, and Load more below. For lists drawn on the server. */
export function PagedList({
  children,
  className,
  resetKey = "",
  picker = true,
  footerClassName,
}: {
  children: ReactNode;
  className?: string;
  resetKey?: string;
  // false when the page shows a PageSizePicker elsewhere.
  picker?: boolean;
  footerClassName?: string;
}) {
  const items = Children.toArray(children);
  const { size, limit, setSize, more } = usePaging(resetKey);
  return (
    <>
      {picker && (
        <div className="flex justify-end">
          <PageSizeSelect size={size} onChange={setSize} />
        </div>
      )}
      <ul className={className}>{items.slice(0, limit)}</ul>
      <div className={footerClassName}>
        <LoadMore shown={limit} total={items.length} onMore={more} />
      </div>
    </>
  );
}

"use client";

import { useTranslations } from "next-intl";
import type { Outlet } from "@/lib/auth/currentUser";

// Every role picks one or more outlets (only the Super Admin is global, and that
// account is never edited here).
export function OutletPicker({
  idPrefix,
  outlets,
  value,
  onChange,
}: {
  idPrefix: string;
  outlets: Outlet[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const t = useTranslations("Users");

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">
        {t("outletMany")}
      </legend>
      <div className="grid gap-1 sm:grid-cols-2">
        {outlets.map((outlet) => {
          const id = `${idPrefix}-outlet-${outlet.id}`;
          const checked = value.includes(outlet.id);
          return (
            <label key={outlet.id} htmlFor={id} className="flex min-h-11 items-center gap-2.5 text-sm">
              <input
                id={id}
                type="checkbox"
                name={`${idPrefix}-outlets`}
                checked={checked}
                onChange={() =>
                  onChange(checked ? value.filter((v) => v !== outlet.id) : [...value, outlet.id])
                }
                className="size-5 accent-black"
              />
              {outlet.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

"use client";

import { toast } from "@/components/ui/toast";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { importItems } from "@/app/[locale]/(app)/raw-materials/actions";
import { useRouter } from "@/i18n/navigation";
import {
  checkMaterialRows,
  checkPackagingRows,
  header,
  MATERIAL_COLUMNS,
  PACKAGING_COLUMNS,
  readImportFile,
  type CheckedRow,
  type ImportEntry,
  type ImportKind,
} from "@/lib/materials/csv";
import { cardClass, errorClass, inputClass, primaryButtonClass, secondaryButtonClass } from "./ui";

type Mode = "draft" | "submit" | "approve";

/**
 * Upload a CSV and check every row. Rows with problems can be fixed on the page;
 * the ticked rows are saved as drafts, submitted for approval or (Admin) approved,
 * and the rest stay on the page for another round.
 */
export function ImportForm({
  kind,
  locale,
  types,
  existingKeys,
  isAdmin,
}: {
  kind: ImportKind;
  locale: string;
  types: { id: string; name: string }[];
  existingKeys: string[];
  isAdmin: boolean;
}) {
  const t = useTranslations("RawMaterials.import");
  const te = useTranslations("RawMaterials.errors");
  const router = useRouter();
  const existing = useMemo(() => new Set(existingKeys), [existingKeys]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [missingColumns, setMissingColumns] = useState<string[]>([]);
  const [entries, setEntries] = useState<ImportEntry[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [fixing, setFixing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState<Mode | null>(null);

  const columns = kind === "materials" ? MATERIAL_COLUMNS : PACKAGING_COLUMNS;
  const check = (list: ImportEntry[]): CheckedRow<object>[] =>
    kind === "materials" ? checkMaterialRows(list, types, existing) : checkPackagingRows(list, existing);

  const rows = useMemo(
    () => (entries ? check(entries) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, existing, types, kind],
  );
  const okLines = new Set(rows.filter((row) => row.errors.length === 0).map((row) => row.line));
  const bad = rows.filter((row) => row.errors.length > 0);
  const chosen = rows.filter((row) => row.errors.length === 0 && selected.has(row.line));

  async function read(files: FileList | null) {
    const file = files?.[0];
    setError(null);
    setEntries(null);
    setFixing(null);
    setMissingColumns([]);
    if (!file) return;
    setFileName(file.name);
    const result = readImportFile(await file.text(), kind);
    setMissingColumns(result.missingColumns);
    setEntries(result.entries);
    setSelected(new Set(check(result.entries).filter((row) => row.errors.length === 0).map((row) => row.line)));
  }

  function toggle(line: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  }

  function edit(line: number, key: string, value: string) {
    setEntries((current) =>
      (current ?? []).map((entry) => (entry.line === line ? { ...entry, values: { ...entry.values, [key]: value } } : entry)),
    );
  }

  function doneFixing(line: number) {
    setFixing(null);
    if (okLines.has(line)) setSelected((current) => new Set(current).add(line));
  }

  function run(mode: Mode) {
    if (chosen.length === 0) return;
    setError(null);
    setRunning(mode);
    startTransition(async () => {
      const result = await importItems(
        kind,
        chosen.map((row) => row.row as Record<string, unknown>),
        mode,
      );
      setRunning(null);
      if (!result.ok) {
        setError(te.has(result.error) ? te(result.error) : te("UNKNOWN"));
        return;
      }
      toast(mode === "submit" ? "submitted" : mode === "approve" ? "approved" : "imported");
      const done = new Set(chosen.map((row) => row.line));
      const left = (entries ?? []).filter((entry) => !done.has(entry.line));
      if (left.length === 0) {
        router.push(kind === "packaging" ? "/raw-materials?tab=packaging" : "/raw-materials");
        router.refresh();
        return;
      }
      setEntries(left);
      setSelected(new Set());
      setFixing(null);
      router.refresh();
    });
  }

  const nameOf = (row: CheckedRow<object>) => row.values.name || "—";
  const ready = entries !== null && missingColumns.length === 0 && rows.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <section className={cardClass} aria-labelledby="import-file">
        <h2 id="import-file" className="text-base font-semibold">
          {t("step1")}
        </h2>
        <p className="text-sm text-[#3d3f3a]">{kind === "materials" ? t("materialsHint") : t("packagingHint")}</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/${locale}/raw-materials/import/template${kind === "packaging" ? "?tab=packaging" : ""}`}
            className={secondaryButtonClass}
          >
            {t("template")}
          </a>
          <label className={`${primaryButtonClass} cursor-pointer`}>
            {fileName ? t("chooseAgain") : t("choose")}
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => read(event.target.files)}
            />
          </label>
        </div>
        {fileName && <p className="text-sm">{fileName}</p>}
      </section>

      {entries !== null && (
        <section className={cardClass} aria-labelledby="import-check">
          <h2 id="import-check" className="text-base font-semibold">
            {t("step2")}
          </h2>
          {missingColumns.length > 0 ? (
            <p role="alert" className={errorClass}>
              {t("missingColumns", { columns: missingColumns.join(", ") })}
            </p>
          ) : rows.length === 0 ? (
            <p role="alert" className={errorClass}>
              {te("IMPORT_EMPTY")}
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold" role="status">
                {bad.length === 0
                  ? t("allGood", { count: rows.length })
                  : t("someBad", { count: rows.length, bad: bad.length })}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-[#3d3f3a]">{t("selectedCount", { count: chosen.length })}</span>
                <button type="button" className={secondaryButtonClass} onClick={() => setSelected(new Set(okLines))}>
                  {t("selectAllOk", { count: okLines.size })}
                </button>
                <button type="button" className={secondaryButtonClass} onClick={() => setSelected(new Set())}>
                  {t("selectNone")}
                </button>
              </div>
              <ul className="flex flex-col divide-y divide-black/10">
                {rows.map((row) => {
                  const ok = row.errors.length === 0;
                  const open = fixing === row.line;
                  return (
                    <li key={row.line} className="flex flex-col gap-2 py-2 text-sm">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-4">
                        <label className="flex shrink-0 items-center gap-2 sm:w-24">
                          <input
                            type="checkbox"
                            className="size-5 accent-black"
                            checked={ok && selected.has(row.line)}
                            disabled={!ok}
                            onChange={() => toggle(row.line)}
                            aria-label={t("line", { line: row.line })}
                          />
                          <span className="text-[#3d3f3a]">{t("line", { line: row.line })}</span>
                        </label>
                        <span className="min-w-0 flex-1 font-semibold break-words">
                          {nameOf(row)}
                          {row.values.brand && <span className="font-normal text-[#3d3f3a]"> · {row.values.brand}</span>}
                        </span>
                        <span className="flex items-start gap-2 sm:justify-end">
                          {ok ? (
                            <span className="text-[#3d3f3a]">{t("ok")}</span>
                          ) : (
                            <span className="text-[#c4161c]">
                              {row.errors.map((code) => (te.has(code) ? te(code) : code)).join(" ")}
                            </span>
                          )}
                          {(!ok || open) && (
                            <button
                              type="button"
                              className={`${secondaryButtonClass} h-8 shrink-0 px-3`}
                              aria-expanded={open}
                              onClick={() => (open ? doneFixing(row.line) : setFixing(row.line))}
                            >
                              {open ? t("fixDone") : t("fix")}
                            </button>
                          )}
                        </span>
                      </div>
                      {open && (
                        <div className="grid gap-3 rounded-xl bg-[#f3f4f0] p-3 sm:grid-cols-2 lg:grid-cols-3">
                          {columns.map((column) => {
                            const id = `fix-${row.line}-${column.key}`;
                            return (
                              <div key={column.key} className="flex min-w-0 flex-col gap-1">
                                <label htmlFor={id} className="text-xs font-semibold">
                                  {header(column)}
                                </label>
                                <input
                                  id={id}
                                  className={inputClass}
                                  value={row.values[column.key] ?? ""}
                                  list={column.key === "type" ? "import-types" : column.key === "unit" ? "import-units" : undefined}
                                  onChange={(event) => edit(row.line, column.key, event.target.value)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <datalist id="import-types">
                {types.map((type) => (
                  <option key={type.id} value={type.name} />
                ))}
              </datalist>
              <datalist id="import-units">
                <option value="g" />
                <option value="ml" />
                <option value="nos" />
              </datalist>
            </>
          )}
        </section>
      )}

      {ready && (
        <section className={cardClass} aria-labelledby="import-go">
          <h2 id="import-go" className="text-base font-semibold">
            {t("step3")}
          </h2>
          <p className="text-sm text-[#3d3f3a]">{bad.length > 0 ? t("leftOnPage") : t("chooseAction")}</p>
          {error && (
            <p role="alert" className={errorClass}>
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || chosen.length === 0}
              onClick={() => run("draft")}
              className={secondaryButtonClass}
            >
              {running === "draft" ? t("importing") : t("saveDrafts", { count: chosen.length })}
            </button>
            <button
              type="button"
              disabled={pending || chosen.length === 0}
              onClick={() => run("submit")}
              className={primaryButtonClass}
            >
              {running === "submit" ? t("importing") : t("submitForApproval", { count: chosen.length })}
            </button>
            {isAdmin && (
              <button
                type="button"
                disabled={pending || chosen.length === 0}
                onClick={() => run("approve")}
                className={secondaryButtonClass}
              >
                {running === "approve" ? t("importing") : t("approveNowButton", { count: chosen.length })}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

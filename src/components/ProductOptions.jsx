import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { adminApi } from "../lib/api";
import { Button, Card } from "./ui";

/**
 * Options for a product added by hand: e.g. a dumbbell in 2.5 kg, 5 kg and
 * 7.5 kg, or a treadmill with a 2 HP or 3 HP motor, each version at its own
 * price. Up to 3 options (Weight, Colour…); every combination is listed and
 * the ones that don't exist can be switched off.
 *
 * value: { options: [{ name, values: [] }], rows: { [comboKey]: { variantId, sellingPrice, mrp, inStock, sku, enabled } } }
 */
export const MAX_OPTIONS = 3;
const MAX_VERSIONS = 100;

export const emptyOptions = () => ({ options: [], rows: {} });

const keyOf = (choice, names) => names.map((n) => `${n}=${choice[n]}`).join("|");
// Options with a name and at least one choice: the ones that make versions.
const usableNames = (options) => options.filter((o) => o.name.trim() && o.values.length).map((o) => o.name.trim());

/** Every combination of the options' choices, in order. */
export function combinations(options) {
  const usable = options.filter((o) => o.name.trim() && o.values.length);
  if (!usable.length) return [];
  return usable.reduce(
    (list, option) => list.flatMap((choice) => option.values.map((v) => ({ ...choice, [option.name.trim()]: v }))),
    [{}]
  );
}

/** From a saved product. */
export function optionsFromProduct(product) {
  const options = (product?.options || []).map((o) => ({ name: o.name, values: [...(o.values || [])] }));
  const names = options.map((o) => o.name);
  const rows = {};
  for (const v of product?.variants || []) {
    rows[keyOf(v.options || {}, names)] = {
      variantId: v.variantId,
      sellingPrice: v.sellingPrice ?? "",
      mrp: v.mrp && v.mrp !== v.sellingPrice ? v.mrp : "",
      inStock: v.inStock !== false,
      sku: v.sku || "",
      enabled: true,
    };
  }
  // Combinations that weren't saved: they don't exist.
  for (const choice of combinations(options)) {
    const key = keyOf(choice, names);
    if (!rows[key]) rows[key] = { sellingPrice: "", mrp: "", inStock: true, sku: "", enabled: false };
  }
  return { options, rows };
}

/** What the server gets: { options, variants }. */
export function optionsPayload(value) {
  const options = value.options
    .map((o) => ({ name: o.name.trim(), values: o.values }))
    .filter((o) => o.name && o.values.length);
  const names = options.map((o) => o.name);
  const variants = combinations(options)
    .map((choice) => ({ choice, row: value.rows[keyOf(choice, names)] || {} }))
    .filter(({ row }) => row.enabled !== false)
    .map(({ choice, row }) => ({
      ...(row.variantId ? { variantId: row.variantId } : {}),
      options: choice,
      sellingPrice: row.sellingPrice,
      mrp: row.mrp,
      inStock: row.inStock !== false,
      sku: row.sku || "",
    }));
  return { options, variants };
}

/** Why it can't be saved yet ("" = fine). */
export function optionsProblem(value) {
  const { options, variants } = optionsPayload(value);
  if (value.options.some((o) => !o.name.trim() && o.values.length)) return "give every option a name";
  if (value.options.some((o) => o.name.trim() && !o.values.length)) return "add at least one choice to every option";
  const names = options.map((o) => o.name.toLowerCase());
  if (new Set(names).size !== names.length) return "use different names for the options";
  if (!options.length) return "";
  if (!variants.length) return "switch on at least one version";
  if (variants.length > MAX_VERSIONS) return `keep it to ${MAX_VERSIONS} versions`;
  if (variants.some((v) => !(Number(v.sellingPrice) > 0))) return "enter a price for every version";
  return "";
}

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function ProductOptions({ value, onChange, categorySlug }) {
  const [drafts, setDrafts] = useState({}); // option index → text being typed
  const [fillPrice, setFillPrice] = useState("");
  const { data: suggestionData } = useQuery({
    queryKey: ["option-suggestions", categorySlug],
    queryFn: () => adminApi.optionSuggestions(categorySlug),
    enabled: Boolean(categorySlug),
    staleTime: 5 * 60_000,
  });

  const options = value.options;
  const names = usableNames(options);
  const setOptions = (next) => onChange({ ...value, options: next });
  const setRow = (key, patch) =>
    onChange({ ...value, rows: { ...value.rows, [key]: { inStock: true, enabled: true, ...value.rows[key], ...patch } } });

  // Renaming an option keeps the prices already typed.
  const renameOption = (i, name) => {
    const from = options[i].name.trim();
    const to = name.trim();
    const nextOptions = options.map((o, j) => (j === i ? { ...o, name } : o));
    if (!from || !to || from === to) return onChange({ ...value, options: nextOptions });
    const rows = {};
    for (const [key, row] of Object.entries(value.rows)) {
      const renamed = key
        .split("|")
        .map((pair) => {
          const at = pair.indexOf("=");
          return pair.slice(0, at) === from ? `${to}=${pair.slice(at + 1)}` : pair;
        })
        .join("|");
      rows[renamed] = row;
    }
    onChange({ options: nextOptions, rows });
  };

  const addValues = (i, text) => {
    const values = String(text)
      .split(",")
      .map((v) => v.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (!values.length) return;
    setOptions(options.map((o, j) => (j === i ? { ...o, values: [...new Set([...o.values, ...values])] } : o)));
    setDrafts((d) => ({ ...d, [i]: "" }));
  };
  const removeValue = (i, v) => setOptions(options.map((o, j) => (j === i ? { ...o, values: o.values.filter((x) => x !== v) } : o)));
  const removeOption = (i) => setOptions(options.filter((_, j) => j !== i));
  const useSuggestion = (s) => {
    if (options.some((o) => o.name.trim().toLowerCase() === s.name.toLowerCase())) return;
    setOptions([...options.filter((o) => o.name.trim() || o.values.length), { name: s.name, values: [...s.values] }].slice(0, MAX_OPTIONS));
  };

  const combos = combinations(options);
  const suggestions = (suggestionData?.suggestions || []).filter(
    (s) => !options.some((o) => o.name.trim().toLowerCase() === s.name.toLowerCase())
  );
  const enabledCount = combos.filter((c) => value.rows[keyOf(c, names)]?.enabled !== false).length;
  const prices = combos
    .map((c) => value.rows[keyOf(c, names)])
    .filter((r) => r?.enabled !== false && Number(r?.sellingPrice) > 0)
    .map((r) => Number(r.sellingPrice));

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-navy">Options (weight, size, speed…)</h2>
          <p className="text-xs text-slate-500">
            Sold in several versions at different prices? Add an option, e.g. Weight: 2.5 kg, 5 kg, 7.5 kg. Customers pick one before
            adding it to the cart.
          </p>
        </div>
        {options.length < MAX_OPTIONS && (
          <Button variant="secondary" onClick={() => setOptions([...options, { name: "", values: [] }])}>
            <Plus className="size-4" /> Add option
          </Button>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="mb-2 flex items-center gap-1 text-xs font-medium text-slate-600">
            <Sparkles className="size-3.5" /> Other products in {suggestionData.from} use:
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                disabled={options.length >= MAX_OPTIONS}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:border-brand disabled:opacity-40"
                onClick={() => useSuggestion(s)}
                title="Add this option; remove the choices you don't sell"
              >
                <span className="font-medium text-navy">{s.name}</span>
                <span className="ml-1 text-xs text-slate-500">
                  {s.values.slice(0, 6).join(", ")}
                  {s.values.length > 6 ? ` +${s.values.length - 6} more` : ""}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {options.map((option, i) => (
        <div key={i} className="rounded-lg border border-slate-200 p-3">
          <div className="mb-2 flex items-center gap-2">
            <input
              className="input max-w-xs"
              placeholder="Option name, e.g. Weight"
              value={option.name}
              maxLength={30}
              onChange={(e) => renameOption(i, e.target.value)}
            />
            <button type="button" className="ml-auto rounded p-1.5 text-red-500 hover:bg-red-50" title="Remove this option" onClick={() => removeOption(i)}>
              <Trash2 className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {option.values.map((v) => (
              <span key={v} className="inline-flex items-center gap-1 rounded-full bg-navy/5 px-2.5 py-1 text-sm text-navy">
                {v}
                <button type="button" className="text-slate-400 hover:text-red-500" aria-label={`Remove ${v}`} onClick={() => removeValue(i, v)}>
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
            <input
              className="input w-56 !py-1"
              placeholder={option.values.length ? "Add another choice" : "Type a choice, press Enter"}
              value={drafts[i] || ""}
              maxLength={80}
              onChange={(e) => setDrafts((d) => ({ ...d, [i]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addValues(i, drafts[i] || "");
                }
              }}
              onBlur={() => addValues(i, drafts[i] || "")}
            />
          </div>
          <p className="mt-1 text-xs text-slate-400">Several at once: separate with commas (2.5 kg, 5 kg, 7.5 kg).</p>
        </div>
      ))}

      {combos.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm font-medium text-navy">
              Versions and prices{" "}
              <span className="font-normal text-slate-500">
                ({enabledCount} of {combos.length} sold
                {prices.length ? `, ${prices.length > 1 && Math.min(...prices) !== Math.max(...prices) ? `${inr(Math.min(...prices))} – ${inr(Math.max(...prices))}` : inr(prices[0])}` : ""})
              </span>
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              Same price for all empty ones:
              <input className="input w-28 !py-1" type="number" min="0" value={fillPrice} onChange={(e) => setFillPrice(e.target.value)} />
              <Button
                variant="secondary"
                disabled={!(Number(fillPrice) > 0)}
                onClick={() => {
                  const rows = { ...value.rows };
                  for (const c of combos) {
                    const key = keyOf(c, names);
                    if (rows[key]?.enabled !== false && !(Number(rows[key]?.sellingPrice) > 0)) rows[key] = { inStock: true, enabled: true, ...rows[key], sellingPrice: fillPrice };
                  }
                  onChange({ ...value, rows });
                }}
              >
                Fill
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2">Sold</th>
                  <th className="px-3 py-2">Version</th>
                  <th className="px-3 py-2">Price (₹)</th>
                  <th className="px-3 py-2">MRP (₹)</th>
                  <th className="px-3 py-2">In stock</th>
                  <th className="px-3 py-2">SKU</th>
                </tr>
              </thead>
              <tbody>
                {combos.map((choice) => {
                  const key = keyOf(choice, names);
                  const row = value.rows[key] || {};
                  const on = row.enabled !== false;
                  const label = names.map((n) => choice[n]).join(" / ");
                  return (
                    <tr key={key} className={on ? "" : "bg-slate-50 text-slate-400"}>
                      <td className="px-3 py-1.5">
                        <input type="checkbox" checked={on} aria-label={`We sell ${label}`} onChange={(e) => setRow(key, { enabled: e.target.checked })} />
                      </td>
                      <td className="px-3 py-1.5 font-medium">{label}</td>
                      <td className="px-3 py-1.5">
                        <input
                          className="input w-28 !py-1"
                          type="number"
                          min="0"
                          disabled={!on}
                          aria-label={`Price of ${label}`}
                          value={row.sellingPrice ?? ""}
                          onChange={(e) => setRow(key, { sellingPrice: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          className="input w-28 !py-1"
                          type="number"
                          min="0"
                          disabled={!on}
                          placeholder="optional"
                          aria-label={`MRP of ${label}`}
                          value={row.mrp ?? ""}
                          onChange={(e) => setRow(key, { mrp: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <input type="checkbox" disabled={!on} checked={row.inStock !== false} aria-label={`${label} in stock`} onChange={(e) => setRow(key, { inStock: e.target.checked })} />
                      </td>
                      <td className="px-3 py-1.5">
                        <input className="input w-32 !py-1" disabled={!on} placeholder="optional" value={row.sku || ""} maxLength={60} onChange={(e) => setRow(key, { sku: e.target.value })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Untick a version you don't sell (e.g. 7.5 kg only in black). The product shows “from” its cheapest version.
          </p>
        </div>
      )}
    </Card>
  );
}

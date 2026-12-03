import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Card } from "./ui";

/**
 * Highlights, features and the specifications table of a product, as the
 * website shows them:
 *   Highlights      short key points            "Foldable", "2 HP motor"
 *   Features        longer selling points       "Shock absorbers protect your knees"
 *   Specifications  Name | Value table          Motor | 2 HP
 *
 * Pasting several lines (or a table copied from Excel or a website) into
 * a box adds one row per line.
 *
 * value: { highlights: [""], features: [""], specifications: [{ name, value }] }
 */
const COMMON_SPECS = [
  "Country of Origin", "Warranty", "Weight", "Dimensions", "Max User Weight", "Material",
  "Colour", "Motor", "Speed", "Model Number", "Size",
];

export const emptyDetails = () => ({ highlights: [], features: [], specifications: [] });

/** From the product (admin API answer). */
export const detailsFromProduct = (p) => ({
  highlights: [...(p.highlights || [])],
  features: [...(p.features || [])],
  specifications: (p.specifications || []).map((r) => ({ name: r.name, value: r.value })),
});

/** What the server gets (empty rows left out). */
export const detailsPayload = (d) => ({
  highlights: d.highlights.map((l) => l.trim()).filter(Boolean),
  features: d.features.map((l) => l.trim()).filter(Boolean),
  specifications: d.specifications
    .map((r) => ({ name: r.name.trim(), value: r.value.trim() }))
    .filter((r) => r.name || r.value),
});

/** Why it can't be saved yet ("" = fine). */
export function detailsProblem(d) {
  const rows = detailsPayload(d).specifications;
  const noValue = rows.find((r) => r.name && !r.value);
  if (noValue) return `specification "${noValue.name}" has no value`;
  const noName = rows.find((r) => !r.name);
  if (noName) return `specification "${noName.value}" has no name`;
  const names = rows.map((r) => r.name.toLowerCase().replace(/:$/, ""));
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) return `specification "${twice}" is there twice`;
  return "";
}

const move = (list, i, by) => {
  const next = [...list];
  const [item] = next.splice(i, 1);
  next.splice(i + by, 0, item);
  return next;
};

/** "Motor: 2 HP", "Motor<TAB>2 HP", "Motor - 2 HP" → { name, value } */
function splitSpec(line) {
  const text = line.replace(/^[\s•*-]+/, "").trim();
  const m = /^([^\t:|]{1,40})\s*(?:\t|:|\|)\s*(.+)$/.exec(text) || /^(.{1,40}?)\s+[-–]\s+(.+)$/.exec(text);
  return m ? { name: m[1].trim(), value: m[2].trim() } : { name: text, value: "" };
}

const lines = (text) =>
  text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•*-]+/, "").trim())
    .filter(Boolean);

function ListEditor({ title, hint, items, onChange, placeholder, addLabel, max }) {
  const set = (i, text) => onChange(items.map((x, j) => (j === i ? text : x)));
  // Several lines pasted in one box: one item each.
  const onPaste = (i) => (e) => {
    const pasted = lines(e.clipboardData.getData("text"));
    if (pasted.length < 2) return;
    e.preventDefault();
    const before = items.slice(0, i);
    const current = items[i]?.trim() ? [items[i]] : [];
    onChange([...before, ...current, ...pasted, ...items.slice(i + 1)].slice(0, max));
  };
  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold text-navy">{title}</h2>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 text-right text-xs text-slate-400">{i + 1}.</span>
          <input
            className="input"
            value={item}
            maxLength={300}
            placeholder={placeholder}
            onChange={(e) => set(i, e.target.value)}
            onPaste={onPaste(i)}
            onKeyDown={(e) => {
              // Enter: a new line below.
              if (e.key === "Enter") {
                e.preventDefault();
                if (items.length < max) onChange([...items.slice(0, i + 1), "", ...items.slice(i + 1)]);
                requestAnimationFrame(() => e.target.closest(".space-y-3")?.querySelectorAll("input")[i + 1]?.focus());
              }
            }}
            aria-label={`${title} ${i + 1}`}
          />
          <RowButtons
            onUp={i > 0 ? () => onChange(move(items, i, -1)) : null}
            onDown={i < items.length - 1 ? () => onChange(move(items, i, 1)) : null}
            onRemove={() => onChange(items.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline" onClick={() => onChange([...items, ""])}>
          <Plus className="size-4" /> {addLabel}
        </button>
      )}
    </Card>
  );
}

function RowButtons({ onUp, onDown, onRemove }) {
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25" disabled={!onUp} onClick={onUp} aria-label="Move up">
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25" disabled={!onDown} onClick={onDown} aria-label="Move down">
        <ArrowDown className="size-4" />
      </button>
      <button type="button" className="rounded p-1 text-red-500 hover:bg-red-50" onClick={onRemove} aria-label="Remove">
        <Trash2 className="size-4" />
      </button>
    </span>
  );
}

function SpecTable({ rows, onChange, sku, brand }) {
  const set = (i, key, text) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: text } : r)));
  const used = new Set(rows.map((r) => r.name.trim().toLowerCase()));
  // A table pasted (from Excel, a supplier's page…): one row per line.
  const onPaste = (i) => (e) => {
    const pasted = lines(e.clipboardData.getData("text"));
    const many = pasted.length > 1 || (pasted.length === 1 && /\t|:/.test(pasted[0]));
    if (!many) return;
    e.preventDefault();
    const current = rows[i]?.name.trim() || rows[i]?.value.trim() ? [rows[i]] : [];
    onChange([...rows.slice(0, i), ...current, ...pasted.map(splitSpec), ...rows.slice(i + 1)].slice(0, 50));
  };
  return (
    <Card className="space-y-3 p-4">
      <div>
        <h2 className="text-sm font-semibold text-navy">Specifications</h2>
        <p className="text-xs text-slate-500">
          The table on the product page. Tip: copy a specifications table from Excel or a brand's website and paste it into the first box:
          each line becomes a row.
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="w-[38%] px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Value</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[["SKU", sku], ["Brand", brand]].map(([name, value]) => (
              <tr key={name} className="bg-slate-50/60 text-slate-400">
                <td className="px-3 py-2">{name}</td>
                <td className="px-3 py-2" colSpan={2}>
                  {value || "—"} <span className="text-xs">(filled in automatically)</span>
                </td>
              </tr>
            ))}
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="px-2 py-1.5">
                  <input
                    className="input !py-1.5"
                    value={r.name}
                    maxLength={40}
                    placeholder="e.g. Motor"
                    list="spec-names"
                    onChange={(e) => set(i, "name", e.target.value)}
                    onPaste={onPaste(i)}
                    aria-label={`Specification ${i + 1} name`}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    className="input !py-1.5"
                    value={r.value}
                    maxLength={300}
                    placeholder="e.g. 2 HP"
                    onChange={(e) => set(i, "value", e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        onChange([...rows.slice(0, i + 1), { name: "", value: "" }, ...rows.slice(i + 1)]);
                        requestAnimationFrame(() => e.target.closest("tbody")?.querySelectorAll("tr")[i + 3]?.querySelector("input")?.focus());
                      }
                    }}
                    aria-label={`Specification ${i + 1} value`}
                  />
                </td>
                <td className="px-1">
                  <RowButtons
                    onUp={i > 0 ? () => onChange(move(rows, i, -1)) : null}
                    onDown={i < rows.length - 1 ? () => onChange(move(rows, i, 1)) : null}
                    onRemove={() => onChange(rows.filter((_, j) => j !== i))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <datalist id="spec-names">
        {COMMON_SPECS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className="mr-2 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          onClick={() => onChange([...rows, { name: "", value: "" }])}
        >
          <Plus className="size-4" /> Add row
        </button>
        <span className="text-xs text-slate-400">Quick add:</span>
        {COMMON_SPECS.filter((n) => !used.has(n.toLowerCase())).map((n) => (
          <button
            key={n}
            type="button"
            className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:border-brand hover:text-brand"
            onClick={() => onChange([...rows.filter((r) => r.name.trim() || r.value.trim()), { name: n, value: "" }])}
          >
            + {n}
          </button>
        ))}
      </div>
    </Card>
  );
}

export default function ProductDetailsEditor({ value, onChange, sku = "", brand = "" }) {
  const set = (key, list) => onChange({ ...value, [key]: list });
  return (
    <>
      <ListEditor
        title="Highlights"
        hint="Short key points customers see first, e.g. “Foldable design”, “2 HP motor”. 3 to 6 work best."
        items={value.highlights}
        onChange={(l) => set("highlights", l)}
        placeholder="e.g. Foldable design"
        addLabel="Add highlight"
        max={12}
      />
      <ListEditor
        title="Features"
        hint="Selling points in a sentence, e.g. “Shock absorbers protect your knees”. Press Enter for the next one; paste several lines to add them all."
        items={value.features}
        onChange={(l) => set("features", l)}
        placeholder="e.g. Shock absorbers protect your knees"
        addLabel="Add feature"
        max={40}
      />
      <SpecTable rows={value.specifications} onChange={(r) => set("specifications", r)} sku={sku} brand={brand} />
    </>
  );
}

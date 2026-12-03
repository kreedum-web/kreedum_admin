import { Field } from "./ui";

/** Description of a product, and (products added here) its SKU. Highlights, features and specifications: ProductDetailsEditor. */
export default function ProductTextFields({ form, set, showSku = true }) {
  return (
    <>
      {showSku && (
        <Field label="SKU / model number" hint="Optional. Shown on the product page and searchable.">
          <input className="input" value={form.sku} maxLength={60} onChange={(e) => set("sku", e.target.value)} />
        </Field>
      )}
      <Field label="Description">
        <textarea className="input min-h-40" value={form.descriptionText} maxLength={5000} onChange={(e) => set("descriptionText", e.target.value)} />
      </Field>
    </>
  );
}

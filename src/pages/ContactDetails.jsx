import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { adminApi, errorMessage } from "../lib/api";
import { date } from "../lib/format";
import { Button, Card, ErrorBox, Field, Spinner } from "../components/ui";

/**
 * Website content › Contact details: phone, WhatsApp, email, address, stores
 * and social links shown all over the website (footer, Contact us page,
 * WhatsApp and call buttons, order help, policies). Saved here, the website
 * shows them within about a minute.
 */
const SOCIAL = [
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["youtube", "YouTube"],
  ["linkedin", "LinkedIn"],
  ["x", "X (Twitter)"],
];
const MAX_STORES = 6;
const EMPTY_STORE = { name: "", category: "", address: "", phone: "", hours: "", mapsUrl: "" };

const formOf = (c) => ({
  phone: c.phone || "",
  whatsapp: c.whatsapp || "",
  email: c.email || "",
  address: c.address || "",
  mapsUrl: c.mapsUrl || "",
  hours: c.hours || "",
  stores: (c.stores || []).map((s) => ({ ...EMPTY_STORE, ...s })),
  social: Object.fromEntries(SOCIAL.map(([k]) => [k, c.social?.[k] || ""])),
});

export default function ContactDetails() {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["contact-settings"], queryFn: adminApi.contactSettings });
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (data) setForm(formOf(data));
  }, [data]);

  const save = useMutation({
    mutationFn: () => adminApi.saveContactSettings(form),
    onSuccess: (saved) => {
      queryClient.setQueryData(["contact-settings"], saved);
      toast.success("Saved. The website shows the new details within a minute.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (error) return <ErrorBox error={errorMessage(error)} retry={refetch} />;
  if (isLoading || !form) return <Spinner />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setStore = (i, k, v) => setForm((f) => ({ ...f, stores: f.stores.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));
  const moveStore = (i, by) =>
    setForm((f) => {
      const stores = [...f.stores];
      const [s] = stores.splice(i, 1);
      stores.splice(i + by, 0, s);
      return { ...f, stores };
    });
  const changed = JSON.stringify(form) !== JSON.stringify(formOf(data));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Shown in the footer, on the Contact us page, on the WhatsApp and Call buttons, in order help and in the policies.
          {data.saved ? ` Last saved ${date(data.updatedAt)}${data.updatedBy ? ` by ${data.updatedBy}` : ""}.` : " Not changed here yet: these are the website's current details."}
        </p>
        <Button loading={save.isPending} disabled={!changed} onClick={() => save.mutate()}>
          Save contact details
        </Button>
      </div>

      <Card className="space-y-4 p-4">
        <h2 className="text-sm font-semibold text-navy">Main contact</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone number" hint="As customers should see it, e.g. +91 75700 02458. The Call buttons dial this number.">
            <input className="input" value={form.phone} maxLength={30} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="WhatsApp number" hint="Leave empty if it's the same as the phone number.">
            <input className="input" value={form.whatsapp} maxLength={30} placeholder={form.phone} onChange={(e) => set("whatsapp", e.target.value)} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={form.email} maxLength={120} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Opening hours (optional)" hint="Shown in the footer, e.g. Mon–Sun 10:30 AM – 9 PM">
            <input className="input" value={form.hours} maxLength={120} onChange={(e) => set("hours", e.target.value)} />
          </Field>
        </div>
        <Field label="Address" hint="Shown in the footer and the policies.">
          <textarea className="input" rows={2} value={form.address} maxLength={300} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <Field label="Google Maps link (optional)" hint="Opened by “Get directions”. Leave empty to search the address on Google Maps.">
          <input className="input" value={form.mapsUrl} maxLength={500} placeholder="https://maps.app.goo.gl/…" onChange={(e) => set("mapsUrl", e.target.value)} />
        </Field>
      </Card>

      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-navy">Stores</h2>
            <p className="text-xs text-slate-500">The store cards on the Contact us page, in this order.</p>
          </div>
          <Button variant="secondary" disabled={form.stores.length >= MAX_STORES} onClick={() => set("stores", [...form.stores, { ...EMPTY_STORE }])}>
            <Plus className="size-4" /> Add store
          </Button>
        </div>
        {form.stores.length === 0 && <p className="text-sm text-slate-500">No stores: the Contact us page shows only the main contact.</p>}
        {form.stores.map((s, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-3">
            <div className="mb-3 flex items-center gap-1">
              <span className="text-sm font-medium text-navy">Store {i + 1}</span>
              <button className="ml-auto rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => moveStore(i, -1)} aria-label="Move up"><ArrowUp className="size-4" /></button>
              <button className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === form.stores.length - 1} onClick={() => moveStore(i, 1)} aria-label="Move down"><ArrowDown className="size-4" /></button>
              <button
                className="rounded p-1 text-red-500 hover:bg-red-50"
                aria-label={`Remove store ${i + 1}`}
                onClick={() => confirm(`Remove "${s.name || `Store ${i + 1}`}" from the Contact us page?`) && set("stores", form.stores.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input className="input" value={s.name} maxLength={100} onChange={(e) => setStore(i, "name", e.target.value)} />
              </Field>
              <Field label="What it sells (optional)">
                <input className="input" value={s.category} maxLength={150} onChange={(e) => setStore(i, "category", e.target.value)} />
              </Field>
              <Field label="Phone">
                <input className="input" value={s.phone} maxLength={30} onChange={(e) => setStore(i, "phone", e.target.value)} />
              </Field>
              <Field label="Opening hours" hint="Up to 4 lines.">
                <textarea className="input" rows={2} value={s.hours} maxLength={200} onChange={(e) => setStore(i, "hours", e.target.value)} />
              </Field>
              <Field label="Address">
                <textarea className="input" rows={2} value={s.address} maxLength={300} onChange={(e) => setStore(i, "address", e.target.value)} />
              </Field>
              <Field label="Google Maps link (optional)">
                <input className="input" value={s.mapsUrl} maxLength={500} onChange={(e) => setStore(i, "mapsUrl", e.target.value)} />
              </Field>
            </div>
          </div>
        ))}
      </Card>

      <Card className="space-y-4 p-4">
        <div>
          <h2 className="text-sm font-semibold text-navy">Social media</h2>
          <p className="text-xs text-slate-500">The icons in the footer. Leave a link empty to hide that icon.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL.map(([k, label]) => (
            <Field key={k} label={label}>
              <input
                className="input"
                value={form.social[k]}
                maxLength={500}
                placeholder="https://…"
                onChange={(e) => set("social", { ...form.social, [k]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button loading={save.isPending} disabled={!changed} onClick={() => save.mutate()}>
          Save contact details
        </Button>
      </div>
    </div>
  );
}

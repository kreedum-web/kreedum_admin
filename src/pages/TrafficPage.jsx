import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi, errorMessage } from "../lib/api";
import { Link } from "react-router-dom";
import { money, number, STORE_URL } from "../lib/format";
import { Card, ErrorBox, PageHeader, Spinner, Tabs } from "../components/ui";
import BarChart, { RankBars } from "../components/BarChart";

const DEVICE = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" };

// 0 → "12 am", 13 → "1 pm"
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

// "3 min 05 s", "45 s"
function duration(seconds) {
  if (seconds == null) return "—";
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
}

const VIEWS = [
  { value: "visitors", label: "Visitors" },
  { value: "interest", label: "What they look at" },
  { value: "places", label: "Where they are" },
];

// The last 12 months, newest first: [{ value: "2026-12", label: "December 2026" }, …]
function recentMonths(now = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return {
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en-IN", { month: "long", year: "numeric" }),
    };
  });
}
const MONTHS = recentMonths();

// "today", "in the last 7 days", "in November 2026": for the small print under numbers.
const periodText = (period) =>
  !period ? "" : period.label === "Today" ? "today" : period.month ? `in ${period.label}` : period.label.toLowerCase();

export default function TrafficPage() {
  // { days: 1 | 7 | 30 | 90 } or { month: "2026-11" }
  const [period, setPeriod] = useState({ days: 30 });
  const [view, setView] = useState("visitors");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["traffic", period],
    queryFn: () => adminApi.traffic(period),
    // Today and this month change as people visit; older months don't.
    refetchInterval: period.month && period.month !== MONTHS[0].value ? false : 60_000,
  });
  const days = periodText(data?.period);

  return (
    <>
      <PageHeader title="Traffic" subtitle="Visitors to shop.kreedum.com. A visitor is one browser; it's counted once per day however many pages they open." />
      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <Tabs tabs={VIEWS} value={view} onChange={setView} />
        <div className="flex flex-wrap items-end gap-3">
          <Tabs
            tabs={[
              { value: 1, label: "Today" },
              ...[7, 30, 90].map((d) => ({ value: d, label: `Last ${d} days` })),
            ]}
            value={period.days ?? null}
            onChange={(d) => setPeriod({ days: d })}
          />
          <select
            className={`input mb-2 !w-auto !py-1.5 text-sm ${period.month ? "border-brand font-medium text-brand" : ""}`}
            value={period.month || ""}
            onChange={(e) => setPeriod(e.target.value ? { month: e.target.value } : { days: 30 })}
            aria-label="Choose a month"
          >
            <option value="">Month…</option>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
      </div>
      {error ? (
        <ErrorBox error={errorMessage(error)} retry={refetch} />
      ) : isLoading ? (
        <Spinner />
      ) : view === "interest" ? (
        <Interest data={data} days={days} />
      ) : view === "places" ? (
        <Places data={data} />
      ) : (
        <>
          <TimeCards time={data.time} />
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">On the store now</p>
              <p className="mt-1 text-2xl font-semibold text-navy">{data.liveNow.visitors}</p>
              <p className="text-xs text-slate-500">active in the last 5 minutes</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Visitors</p>
              <p className="mt-1 text-2xl font-semibold text-navy">{number(data.totals.visitors)}</p>
              <p className="text-xs text-slate-500">different people, {days}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pages viewed</p>
              <p className="mt-1 text-2xl font-semibold text-navy">{number(data.totals.pageViews)}</p>
              <p className="text-xs text-slate-500">{days}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pages per visitor</p>
              <p className="mt-1 text-2xl font-semibold text-navy">
                {data.totals.visitors ? (data.totals.pageViews / data.totals.visitors).toFixed(1) : "—"}
              </p>
              <p className="text-xs text-slate-500">on average</p>
            </Card>
          </div>

          <Card className="mt-5 p-4">
            <h2 className="mb-3 text-sm font-semibold text-navy">{data.byHour ? "Visitors per hour, today" : `Visitors per day, ${days}`}</h2>
            <BarChart
              data={data.byHour || data.byDay}
              valueKey="visitors"
              format={(v) => `${number(v)} visitor${v === 1 ? "" : "s"}`}
              axisFormat={number}
              detail={(d) => `${number(d.pageViews)} pages viewed`}
              label={data.byHour ? "Visitors per hour" : "Visitors per day"}
              labelOf={data.byHour ? (d) => hourLabel(d.hour) : undefined}
            />
          </Card>

          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <Card className="p-4 lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold text-navy">Most viewed pages</h2>
              {data.topPages.length ? <RankBars rows={data.topPages} labelKey="path" valueKey="views" format={(v) => `${number(v)} views`} /> : <p className="text-sm text-slate-500">No visits yet.</p>}
            </Card>
            <div className="space-y-5">
              <Card className="p-4">
                <h2 className="mb-3 text-sm font-semibold text-navy">Where visitors came from</h2>
                {data.referrers.length ? <RankBars rows={data.referrers} labelKey="source" valueKey="visitors" format={number} /> : <p className="text-sm text-slate-500">No visits yet.</p>}
              </Card>
              <Card className="p-4">
                <h2 className="mb-3 text-sm font-semibold text-navy">Devices</h2>
                {data.devices.length ? (
                  <RankBars rows={data.devices.map((d) => ({ ...d, device: DEVICE[d.device] || d.device }))} labelKey="device" valueKey="visitors" format={number} />
                ) : (
                  <p className="text-sm text-slate-500">No visits yet.</p>
                )}
              </Card>
              {data.liveNow.pages.length > 0 && (
                <Card className="p-4">
                  <h2 className="mb-3 text-sm font-semibold text-navy">Being viewed right now</h2>
                  <RankBars rows={data.liveNow.pages} labelKey="path" valueKey="visitors" format={number} />
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

const Stat = ({ label, value, hint }) => (
  <Card className="p-4">
    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
    <p className="text-xs text-slate-500">{hint}</p>
  </Card>
);

const Empty = ({ children }) => <p className="text-sm text-slate-500">{children}</p>;

/** Time spent: only visits since time measuring was added. */
function TimeCards({ time }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Time per visit" value={duration(time.avgVisitSeconds)} hint="average, from opening the site to leaving" />
      <Stat label="Time on a page" value={duration(time.avgPageSeconds)} hint="average, while the page is on screen" />
      <Stat label="Pages per visit" value={time.avgPagesPerVisit ?? "—"} hint="average" />
      <Stat label="Total time on the store" value={time.totalHours ? `${number(time.totalHours)} h` : "—"} hint={`${number(time.visits)} visits measured`} />
    </div>
  );
}

function ViewsTable({ rows, empty, product = false }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr>
            <th className="pb-2 pr-2 font-medium">#</th>
            <th className="pb-2 pr-3 font-medium">{product ? "Product" : "Name"}</th>
            <th className="pb-2 pr-3 text-right font-medium">Views</th>
            <th className="pb-2 pr-3 text-right font-medium">Visitors</th>
            <th className="pb-2 text-right font-medium">Avg. time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={r.path}>
              <td className="py-2 pr-2 text-slate-400">{i + 1}</td>
              <td className="py-2 pr-3">
                <a href={`${STORE_URL}${r.path}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-brand">
                  {product && (
                    <span className="size-9 shrink-0 overflow-hidden rounded bg-slate-100">
                      {r.image && <img src={r.image} alt="" className="size-full object-contain" />}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-navy">{r.name}</span>
                    {product && (
                      <span className="block truncate text-xs text-slate-500">
                        {r.missing ? "no longer in the catalogue" : [r.brand, r.price ? money(r.price) : ""].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                </a>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">{number(r.views)}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-slate-500">{number(r.visitors)}</td>
              <td className="py-2 text-right tabular-nums text-slate-500">{duration(r.avgSeconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Interest({ data, days }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="p-4 lg:col-span-2">
        <h2 className="mb-3 text-sm font-semibold text-navy">Most viewed products</h2>
        <ViewsTable rows={data.topProducts} product empty={`No product pages opened ${days}.`} />
      </Card>
      <div className="space-y-5">
        <Card className="p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-navy">Most searched</h2>
            <Link to="/search" className="text-xs text-brand hover:underline">All searches</Link>
          </div>
          {data.topSearches.length ? (
            <ul className="space-y-1.5 text-sm">
              {data.topSearches.map((s) => (
                <li key={s.term} className="flex justify-between gap-3">
                  <span className="truncate text-slate-700">
                    {s.term}
                    {s.noResults > 0 && <span className="ml-1 text-xs text-red-600">({s.noResults} found nothing)</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-500">{number(s.searches)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No searches yet.</Empty>
          )}
        </Card>
      </div>
      <Card className="p-4 lg:col-span-2">
        <h2 className="mb-3 text-sm font-semibold text-navy">Most viewed categories</h2>
        <ViewsTable rows={data.topCategories} empty="No category pages opened yet." />
      </Card>
      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold text-navy">Most viewed brands</h2>
        <ViewsTable rows={data.topBrands} empty="No brand pages opened yet." />
      </Card>
    </div>
  );
}

const COUNTRY = { IN: "India", US: "United States", AE: "UAE", GB: "United Kingdom", SG: "Singapore", NP: "Nepal", BD: "Bangladesh", CA: "Canada", AU: "Australia", DE: "Germany", SA: "Saudi Arabia" };

function Places({ data }) {
  const { states, cities, countries } = data.locations;
  const none = !states.length && !cities.length && !countries.length;
  return (
    <>
      {none && (
        <Card className="mb-5 p-4 text-sm text-slate-600">
          No locations yet. They're worked out for visits from now on, a few minutes after each visit.
        </Card>
      )}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy">States (India)</h2>
          {states.length ? <RankBars rows={states} labelKey="name" valueKey="visitors" format={(v) => `${number(v)} visitors`} /> : <Empty>—</Empty>}
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy">Cities</h2>
          {cities.length ? (
            <RankBars
              rows={cities.map((c) => ({ ...c, label: [c.city, c.country === "IN" ? c.region : COUNTRY[c.country] || c.country].filter(Boolean).join(", ") }))}
              labelKey="label"
              valueKey="visitors"
              format={(v) => `${number(v)} visitors`}
            />
          ) : (
            <Empty>—</Empty>
          )}
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-navy">Countries</h2>
          {countries.length ? (
            <RankBars rows={countries.map((c) => ({ ...c, name: COUNTRY[c.country] || c.country }))} labelKey="name" valueKey="visitors" format={(v) => `${number(v)} visitors`} />
          ) : (
            <Empty>—</Empty>
          )}
        </Card>
      </div>
      <p className="mt-3 text-xs text-slate-400">
        Worked out from each visit's internet connection (the address itself isn't stored). Mobile networks sometimes show a nearby big city
        instead of the real one: the state and country are more reliable than the city. Includes GeoLite2 data created by MaxMind.
      </p>
    </>
  );
}

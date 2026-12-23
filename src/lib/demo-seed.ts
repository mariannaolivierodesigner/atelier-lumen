/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabase } from "@/integrations/supabase/client";

/* Solo per l'account demo pubblico.
   1) Una sola volta: toglie i dati di prova creati prima del 24/12/2026.
   2) Riempie ogni sezione con persone inventate e date calcolate da oggi.
   3) Quando l'agenda si svuota, aggiunge nuovi appuntamenti. */
const DEMO_EMAIL = "mariannaolivierodesigner+demo@gmail.com";
const CUTOFF = "2026-12-24T00:00:00+01:00";
const db = supabase as any;

// nome, cognome
const PEOPLE: [string, string][] = [
  ["Giulia", "Ferri"], ["Marco", "Riva"], ["Sara", "Conti"], ["Luca", "Moretti"],
  ["Elena", "Greco"], ["Paolo", "Villa"], ["Chiara", "Fontana"], ["Davide", "Serra"],
];
// [giorni lavorativi da oggi, ora, minuti]
const UPCOMING: [number, number, number][] = [
  [0, 10, 0], [0, 15, 30], [1, 9, 30], [1, 12, 0], [2, 11, 0], [3, 16, 0], [4, 10, 30], [5, 14, 0],
];
const PAST: [number, number, number][] = [
  [-1, 10, 0], [-2, 15, 0], [-4, 11, 30], [-7, 9, 0], [-12, 16, 30], [-20, 12, 0],
];

const fullName = (i: number) => PEOPLE[i % 8]!.join(" ");
const mail = (i: number) => `${PEOPLE[i % 8]!.join(".").toLowerCase()}@demo.example.com`;
const phone = (i: number) => `+39 000 000 00${String(i + 1).padStart(2, "0")}`;

const closed = (d: Date) =>
  d.getDay() === 0 ||
  ["01-01", "01-06", "04-25", "05-01", "06-02", "08-15", "11-01", "12-08", "12-25", "12-26"].includes(
    `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
  );

function at(offset: number, hour = 9, minute = 0) {
  const d = new Date();
  while (closed(d)) d.setDate(d.getDate() + 1);
  for (let left = Math.abs(offset); left > 0; ) {
    d.setDate(d.getDate() + Math.sign(offset));
    if (!closed(d)) left--;
  }
  d.setHours(hour, minute, 0, 0);
  return d;
}
const iso = (offset: number, hour = 9, minute = 0) => at(offset, hour, minute).toISOString();
const day = (offset: number) => at(offset, 12).toISOString().slice(0, 10);
const plus = (value: string, minutes: number) =>
  new Date(new Date(value).getTime() + minutes * 60000).toISOString();

async function put(table: string, rows: object[]): Promise<any[]> {
  if (!rows.length) return [];
  const { data, error } = await db.from(table).insert(rows).select();
  if (error) console.warn("Demo, inserimento non riuscito:", table, error.message);
  return data ?? [];
}

async function read(table: string, columns = "id"): Promise<any[]> {
  const { data } = await db.from(table).select(columns);
  return data ?? [];
}

async function wipe(table: string, keepId?: string) {
  let q = db.from(table).delete().lt("created_at", CUTOFF);
  if (keepId) q = q.neq("id", keepId);
  const { error } = await q;
  if (error) console.warn("Demo, pulizia non riuscita:", table, error.message);
}

async function count(table: string, column: string, value: string) {
  const { count: n, error } = await db
    .from(table)
    .select("id", { count: "exact", head: true })
    .like(column, value);
  if (error) throw error;
  return n ?? 0;
}

async function upcomingCount(table: string) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const { count: n, error } = await db
    .from(table)
    .select("id", { count: "exact", head: true })
    .gte("starts_at", from.toISOString())
    .lt("starts_at", new Date(from.getTime() + 7 * 86400000).toISOString());
  if (error) throw error;
  return (n ?? 0) as number;
}

let running: Promise<boolean> | null = null;

export function seedDemo() {
  running ??= (async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user?.email !== DEMO_EMAIL) return false;
    return seed(data.user.id);
  })()
    .catch((e) => {
      console.warn("Dati demo non aggiunti", e);
      return false;
    })
    .finally(() => {
      running = null;
    });
  return running;
}

async function tenantId() {
  const { data } = await db.from("tenants").select("id").eq("slug", "atelier-lumen").maybeSingle();
  return data?.id as string | undefined;
}

async function bookings(tenant_id: string, customers: any[], slots: [number, number, number][], past: boolean) {
  const [services, staff, locations] = await Promise.all([
    read("services", "id, duration_minutes, price_cents"),
    read("staff"),
    read("locations"),
  ]);
  const rows = await put(
    "bookings",
    slots.map(([d, h, m], i) => ({
      tenant_id,
      location_id: locations[0]?.id ?? null,
      service_id: services[i % (services.length || 1)]?.id ?? null,
      staff_id: staff[i % (staff.length || 1)]?.id ?? null,
      customer_id: customers[i % (customers.length || 1)]?.id ?? null,
      customer_name: fullName(i),
      customer_email: mail(i),
      customer_phone: phone(i % 8),
      starts_at: iso(d, h, m),
      duration_minutes: services[i % (services.length || 1)]?.duration_minutes ?? 60,
      notes: "Prenotazione dimostrativa.",
      status: past ? "completed" : i % 4 === 3 ? "pending" : "confirmed",
    })),
  );
  await put(
    "booking_services",
    rows.flatMap((b) => {
      const s = services.find((x) => x.id === b.service_id);
      return s
        ? [{ booking_id: b.id, service_id: s.id, duration_minutes: s.duration_minutes, price_cents: s.price_cents }]
        : [];
    }),
  );
}

async function seed(me: string) {
  const tenant_id = await tenantId();
  if (!tenant_id) return false;
  if ((await count("customers", "email", "%@demo.example.com")) > 0) {
    if ((await upcomingCount("bookings")) >= 4) return false;
    await bookings(tenant_id, await read("customers"), UPCOMING, false);
    return true;
  }
  for (const t of ["booking_services", "bookings", "customer_notes", "customers", "closures", "staff_absences", "staff_shifts"])
    await wipe(t);
  const customers = await put(
    "customers",
    PEOPLE.map((_, i) => ({
      tenant_id,
      full_name: fullName(i),
      email: mail(i),
      phone: phone(i),
      birth_date: `19${80 + i * 2}-0${(i % 8) + 1}-1${i}`,
      notes: "Scheda dimostrativa. Pelle sensibile.",
      tags: i % 2 ? ["abituale"] : ["nuovo", "viso"],
      marketing_consent: i % 2 === 0,
      privacy_consent: true,
      consent_updated_at: iso(-10),
    })),
  );
  if (!customers.length) return false;
  let staff = await read("staff");
  if (!staff.length)
    staff = await put("staff", [
      { tenant_id, full_name: "Laura Demo", role_title: "Estetista", specialties: ["Viso"] },
      { tenant_id, full_name: "Marta Demo", role_title: "Massaggiatrice", specialties: ["Corpo"] },
    ]);
  if (!(await read("services")).length)
    await put("services", [
      { tenant_id, name: "Pulizia viso", slug: "demo-pulizia-viso", duration_minutes: 60, price_cents: 6000 },
      { tenant_id, name: "Massaggio rilassante", slug: "demo-massaggio", duration_minutes: 50, price_cents: 5500 },
    ]);
  await bookings(tenant_id, customers, UPCOMING, false);
  await bookings(tenant_id, customers, PAST, true);
  await put(
    "customer_notes",
    customers.slice(0, 4).map((c) => ({ tenant_id, customer_id: c.id, author_id: me, author_name: "Studio demo", body: "Ha gradito il trattamento, consigliare il richiamo tra un mese." })),
  );
  await put("closures", [{ tenant_id, start_date: day(20), end_date: day(22), reason: "Ferie del centro", notes: "Chiusura dimostrativa" }]);
  await put(
    "staff_shifts",
    staff.slice(0, 4).flatMap((s) => [1, 2, 3, 4, 5].map((weekday) => ({ tenant_id, staff_id: s.id, weekday, start_time: "09:00", end_time: "20:00" }))),
  );
  if (staff[0])
    await put("staff_absences", [{ tenant_id, staff_id: staff[0].id, start_date: day(12), end_date: day(13), reason: "Corso di aggiornamento" }]);
  return true;
}

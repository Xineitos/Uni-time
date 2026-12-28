// Runs against the local Supabase stack (`npx supabase start`), with made-up people.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";

const url = process.env.TEST_SUPABASE_URL!;
const publishable = process.env.TEST_SUPABASE_KEY!;
const options = { auth: { persistSession: false } };
const admin = createClient(url, process.env.TEST_SUPABASE_SECRET!, options);

interface Person { id: string; db: SupabaseClient }
const people: Person[] = [];
const tag = crypto.randomUUID().slice(0, 8);

async function person(name: string, studentId: string): Promise<Person> {
  const email = `${name.toLowerCase()}-${tag}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "correct horse", email_confirm: true });
  if (error) throw error;
  const db = createClient(url, publishable, options);
  const signIn = await db.auth.signInWithPassword({ email, password: "correct horse" });
  if (signIn.error) throw signIn.error;
  const id = data.user.id;
  for (const r of [
    await db.from("profiles").update({ name: `${name} ${tag}` }).eq("id", id),
    await db.from("private_details").update({ student_id: studentId }).eq("id", id),
    await db.from("timetables").insert({ owner: id, sessions: [{ code: name }] }),
  ]) if (r.error) throw r.error;
  const p = { id, db };
  people.push(p);
  return p;
}

let ana: Person, ben: Person, cat: Person;
beforeAll(async () => {
  if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("These tests only run against a local stack.");
  [ana, ben, cat] = await Promise.all([person("Ana", "1111111"), person("Ben", "2222222"), person("Cat", "3333333")]);
});
afterAll(async () => {
  await Promise.all(people.map((p) => admin.auth.admin.deleteUser(p.id)));
});

const canSee = async (viewer: Person, table: string, column: string, owner: Person) =>
  ((await viewer.db.from(table).select("*").eq(column, owner.id)).data ?? []).length === 1;

it("keeps strangers apart", async () => {
  expect(await canSee(ana, "timetables", "owner", ana)).toBe(true);
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(false);
  expect(await canSee(ana, "profiles", "id", ben)).toBe(false);
});

it("finds people by name, without their ID", async () => {
  const { data } = await ana.db.rpc("search_people", { term: tag });
  expect(data.map((p: { id: string }) => p.id).sort()).toEqual([ben.id, cat.id].sort());
  expect(Object.keys(data[0]).sort()).toEqual(["id", "name"]);
  for (const term of ["2222222", "%%%", "be"]) expect((await ana.db.rpc("search_people", { term })).data).toEqual([]);
});

it("shares timetables only after the request is accepted by the other person", async () => {
  expect((await ana.db.rpc("request_friend", { target: ben.id })).error).toBeNull();
  expect(await canSee(ben, "profiles", "id", ana)).toBe(true);
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(false);
  expect(await canSee(ben, "timetables", "owner", ana)).toBe(false);

  // The sender can't accept their own request, by any route.
  await ana.db.rpc("accept_friend", { target: ben.id });
  await ana.db.rpc("request_friend", { target: ben.id });
  expect((await ana.db.from("friendships").update({ accepted: true }).eq("addressee", ben.id)).error).not.toBeNull();
  expect((await ana.db.from("friendships").insert({ requester: cat.id, addressee: ana.id, accepted: true })).error).not.toBeNull();
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(false);

  await ben.db.rpc("accept_friend", { target: ana.id });
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(true);
  expect(await canSee(ben, "timetables", "owner", ana)).toBe(true);
  expect(await canSee(cat, "timetables", "owner", ana)).toBe(false);
  expect(await canSee(cat, "profiles", "id", ana)).toBe(false);
  expect((await cat.db.from("friendships").select()).data).toEqual([]);
});

it("never shows a student ID to a friend", async () => {
  expect(await canSee(ana, "private_details", "id", ana)).toBe(true);
  expect(await canSee(ana, "private_details", "id", ben)).toBe(false);
  expect(JSON.stringify((await ana.db.from("profiles").select("*")).data)).not.toContain("2222222");
});

it("stops people changing anyone else's data", async () => {
  await ana.db.from("timetables").update({ sessions: [] }).eq("owner", ben.id);
  await ana.db.from("profiles").update({ name: "Hacked" }).eq("id", ben.id);
  expect((await ana.db.from("timetables").upsert({ owner: ben.id, sessions: [] })).error).not.toBeNull();
  expect((await ben.db.from("timetables").select("sessions").eq("owner", ben.id).single()).data!.sessions).toHaveLength(1);
  expect((await ben.db.from("profiles").select("name").eq("id", ben.id).single()).data!.name).toContain("Ben");
});

it("stops sharing as soon as a friend is removed", async () => {
  await cat.db.from("friendships").delete().eq("requester", ana.id);
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(true);
  await ben.db.from("friendships").delete().eq("requester", ana.id);
  expect(await canSee(ana, "timetables", "owner", ben)).toBe(false);
});

it("opens invite links, and accepts when both people ask", async () => {
  const { data } = await cat.db.from("private_details").select("invite_code").single();
  expect((await ana.db.rpc("person_for_invite", { code: data!.invite_code })).data[0].id).toBe(cat.id);
  await ana.db.rpc("request_friend", { target: cat.id });
  await cat.db.rpc("request_friend", { target: ana.id });
  expect(await canSee(ana, "timetables", "owner", cat)).toBe(true);
});

it("erases everything when someone deletes their account, and nobody else's", async () => {
  const dan = await person("Dan", "4444444");
  await dan.db.rpc("request_friend", { target: ben.id });
  await ben.db.rpc("accept_friend", { target: dan.id });
  expect((await dan.db.rpc("delete_my_account")).error).toBeNull();

  for (const [table, column] of [["profiles", "id"], ["private_details", "id"], ["timetables", "owner"], ["friendships", "requester"]]) {
    const { data, error } = await admin.from(table).select().eq(column, dan.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  }
  expect((await admin.auth.admin.getUserById(dan.id)).data.user).toBeNull();
  // Their old sign-in can't put data back.
  expect((await dan.db.from("timetables").insert({ owner: dan.id, sessions: [] })).error).not.toBeNull();
  expect(await canSee(ben, "timetables", "owner", ben)).toBe(true);
  people.splice(people.indexOf(dan), 1);
});

it("gives nothing to people who are signed out", async () => {
  const anon = createClient(url, publishable, options);
  for (const t of ["profiles", "private_details", "timetables", "friendships"]) expect((await anon.from(t).select()).data ?? []).toEqual([]);
  expect((await anon.rpc("search_people", { term: tag })).error).not.toBeNull();
  expect((await anon.rpc("request_friend", { target: ana.id })).error).not.toBeNull();
  expect((await anon.rpc("delete_my_account")).error).not.toBeNull();
});

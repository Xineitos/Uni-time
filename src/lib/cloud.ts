import { mergeSessions } from "./parse";
import { problemsWith } from "./schedule";
import { supabase } from "./supabase";
import type { ClassSession, DeliveryMode, Timetable } from "./types";

export interface Friend {
  id: string;
  name: string;
  status: "accepted" | "incoming" | "outgoing";
  /** null when they haven't saved a timetable, or haven't accepted yet. */
  sessions: ClassSession[] | null;
}

function db() {
  if (!supabase) throw new Error("Accounts are not set up.");
  return supabase;
}

/** Friends' rows were written by someone else's browser, so check their shape before showing them. */
export function cleanSessions(raw: unknown): ClassSession[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");
  const rows = raw.map((r: Record<string, unknown> | null, i): ClassSession => ({
    id: String(i),
    date: text(r?.date), start: text(r?.start), end: text(r?.end),
    code: text(r?.code), title: text(r?.title), activity: text(r?.activity), room: text(r?.room), lecturer: text(r?.lecturer),
    mode: (["online", "in-person"].includes(r?.mode as string) ? r?.mode : "unknown") as DeliveryMode,
  }));
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return mergeSessions(rows.filter((s) => time.test(s.start) && time.test(s.end) && !Number.isNaN(Date.parse(s.date)) && !problemsWith(s).length));
}

export async function loadAccount(uid: string): Promise<Timetable | null> {
  const [profile, details, timetable] = await Promise.all([
    db().from("profiles").select("name").eq("id", uid).single(),
    db().from("private_details").select("student_id").eq("id", uid).single(),
    db().from("timetables").select("sessions").eq("owner", uid).maybeSingle(),
  ]);
  const error = profile.error ?? details.error ?? timetable.error;
  if (error) throw error;
  if (!timetable.data) return null;
  return { profile: { name: profile.data!.name, studentId: details.data!.student_id }, sessions: cleanSessions(timetable.data.sessions) };
}

export async function saveAccount(uid: string, t: Timetable) {
  const results = await Promise.all([
    db().from("profiles").update({ name: t.profile.name.trim() }).eq("id", uid),
    db().from("private_details").update({ student_id: t.profile.studentId.trim() }).eq("id", uid),
    db().from("timetables").upsert({
      owner: uid,
      sessions: t.sessions.map(({ date, start, end, code, title, activity, room, lecturer, mode }) => ({ date, start, end, code, title, activity, room, lecturer, mode })),
      updated_at: new Date().toISOString(),
    }),
  ]);
  const error = results.find((r) => r.error)?.error;
  if (error) throw error;
}

export async function loadFriends(uid: string): Promise<Friend[]> {
  const [links, profiles, timetables] = await Promise.all([
    db().from("friendships").select("requester, addressee, accepted"),
    db().from("profiles").select("id, name").neq("id", uid),
    db().from("timetables").select("owner, sessions").neq("owner", uid),
  ]);
  const error = links.error ?? profiles.error ?? timetables.error;
  if (error) throw error;
  const names = new Map(profiles.data!.map((p) => [p.id as string, p.name as string]));
  const saved = new Map(timetables.data!.map((t) => [t.owner as string, cleanSessions(t.sessions)]));
  return links.data!
    .map((l): Friend => {
      const id: string = l.requester === uid ? l.addressee : l.requester;
      return {
        id,
        name: names.get(id) || "Unnamed student",
        status: l.accepted ? "accepted" : l.requester === uid ? "outgoing" : "incoming",
        sessions: saved.get(id) ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function call<T>(fn: string, args: Record<string, string>) {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export type Person = { id: string; name: string };
export const searchPeople = (term: string) => call<Person[]>("search_people", { term });
export const personForInvite = (code: string) => call<Person[]>("person_for_invite", { code });
export const requestFriend = (target: string) => call<null>("request_friend", { target });
export const acceptFriend = (target: string) => call<null>("accept_friend", { target });

export async function removeFriend(uid: string, other: string) {
  const { error } = await db().from("friendships").delete()
    .or(`and(requester.eq.${uid},addressee.eq.${other}),and(requester.eq.${other},addressee.eq.${uid})`);
  if (error) throw error;
}

export async function myInviteLink(uid: string) {
  const { data, error } = await db().from("private_details").select("invite_code").eq("id", uid).single();
  if (error) throw error;
  return `${location.origin}/?add=${data.invite_code}`;
}

import { supabase } from "@/lib/supabase";

const ITEMS = [
  { page: "today", name: "Today", icon: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></> },
  { page: "timetable", name: "Timetable", icon: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> },
  { page: "friends", name: "Friends", icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.8 3.5 2.7 3.5 5.4" /></> },
  { page: "you", name: "You", icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.2 3.4-7 8-7s8 2.8 8 7" /></> },
];

export function Nav({ page, requests }: { page: string; requests: number }) {
  const here = page === "import" ? "you" : ITEMS.some((i) => i.page === page) ? page : "today";
  return (
    <nav className="main-nav" aria-label="Main">
      {ITEMS.filter((i) => i.page !== "friends" || supabase).map((i) => (
        <a key={i.page} href={`#${i.page}`} aria-current={i.page === here ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{i.icon}</svg>
          {i.name}
          {i.page === "friends" && requests > 0 && <b className="badge">{requests}<span className="sr"> requests</span></b>}
        </a>
      ))}
    </nav>
  );
}

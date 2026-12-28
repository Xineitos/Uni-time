import { StatusRow } from "./Status";
import type { ClassSession } from "@/lib/types";

const NOW = { date: "2027-01-11", minute: 10 * 60 + 15 };
const make = (start: string, end: string, title: string, room: string): ClassSession => ({
  id: title, date: NOW.date, start, end, title, code: "", activity: "", lecturer: "", room, mode: room ? "in-person" : "online",
});

/** Shows a new student what the friends list looks like, using made-up people. */
export function Example() {
  return (
    <figure className="example">
      <figcaption>Example: your friends, right now</figcaption>
      <div inert>
        <StatusRow id="ab" name="Andre" now={NOW} together={false} empty={false} status={{ kind: "class", session: make("09:45", "11:15", "Operating Systems", "2B-3"), since: 30, left: 60, next: null }} />
        <StatusRow id="ea" name="Brianna" now={NOW} together={false} empty={false} status={{ kind: "class", session: make("08:40", "10:30", "Financial Accounting", ""), since: 95, left: 15, next: null }} />
        <StatusRow id="k" name="Chevaughn" now={NOW} together={false} empty={false} status={{ kind: "free", next: make("11:00", "13:00", "Physics", "LAB-3"), wait: 45 }} />
      </div>
    </figure>
  );
}

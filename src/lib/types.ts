export type DeliveryMode = "online" | "in-person" | "unknown";

/** One class on one date. The portal lists every dated class, so there is no "repeats weekly" rule. */
export interface ClassSession {
  id: string;
  /** YYYY-MM-DD, or "" when the screenshot did not show the date heading. */
  date: string;
  /** 24-hour HH:MM */
  start: string;
  end: string;
  code: string;
  title: string;
  activity: string;
  room: string;
  lecturer: string;
  mode: DeliveryMode;
}

/**
 * Taken from the screenshot heading. `studentId` is private: it must never
 * appear in anything another student can see.
 */
export interface StudentProfile {
  name: string;
  studentId: string;
}

export interface Timetable {
  profile: StudentProfile;
  sessions: ClassSession[];
}

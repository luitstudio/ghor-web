// Dates in the reader's own time zone.

const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (d: Date) => Math.round((midnight(new Date()) - midnight(d)) / DAY);

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

function date(d: Date) {
  const thisYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(thisYear ? {} : { year: 'numeric' }) });
}

/** In the list: "4:20 pm", "Yesterday", "Mon", "12 Dec". */
export function listTime(iso: string): string {
  const d = new Date(iso);
  const n = daysAgo(d);
  if (n <= 0) return clock(iso);
  if (n === 1) return 'Yesterday';
  return n < 7 ? d.toLocaleDateString('en-IN', { weekday: 'short' }) : date(d);
}

/** Between messages: "Today", "Yesterday", "Monday", "Mon, 12 Dec". */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const n = daysAgo(d);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return n < 7 ? d.toLocaleDateString('en-IN', { weekday: 'long' }) : `${d.toLocaleDateString('en-IN', { weekday: 'short' })}, ${date(d)}`;
}

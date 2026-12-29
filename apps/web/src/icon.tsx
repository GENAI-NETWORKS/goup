import type { CSSProperties } from "react";

const paths: Record<string, string> = {
  assessments: "M4 5h7v6H4z M14 5h6v6h-6z M4 14h7v6H4z M14 14h6v6h-6z",
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  domains: "M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  questions: "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4",
  tests: "M9 3h6v4H9z M9 5H5v16h14V5h-4 M8 12l2 2 5-5 M8 17h8",
  content: "M4 20l4-1 12-12-3-3L5 16l-1 4z M14 7l3 3",
  settings: "M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3z M9 12l2 2 4-5",
  students: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21v-2a8 8 0 0 1 16 0v2",
  results: "M4 20h16 M7 16v-5 M12 16V5 M17 16V8",
  audit: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2",
  complete: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M8 12l3 3 5-6",
  alert: "M12 3 2 20h20L12 3z M12 9v4 M12 16h.01",
  trend: "M3 17l6-6 4 4 8-9 M15 6h6v6",
  score: "M5 20V9h4v11 M10 20V4h4v16 M15 20V7h4v13 M3 20h18",
  lock: "M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3"
};
export function Icon({ name, size = 20, style }: { name: string; size?: number; style?: CSSProperties }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}><path d={paths[name] ?? paths.dashboard}/></svg>;
}

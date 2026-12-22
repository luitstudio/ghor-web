import { Home } from "lucide-react";

// The GHOR wordmark — the "O" is a house in a GHOR-blue disc (matches the approved
// mockups in /assets). Deliberately NOT a link: callers wrap it in <Link> where it should
// navigate. It used to render its own <a href="#">, which nested an <a> inside every
// <Link> that wrapped it and broke hydration (found 2026-09-26).
// `variant="mark"` renders only the wordmark's house disc, for the collapsed app rail
// where the full wordmark does not fit — the same mark, not a new logo.
export function Logo({
  size = "md",
  tone = "ink",
  variant = "wordmark"
}: {
  size?: "sm" | "md" | "lg";
  tone?: "ink" | "white";
  variant?: "wordmark" | "mark";
}) {
  const text = size === "sm" ? "text-xl" : size === "lg" ? "text-[1.6rem] md:text-[1.95rem]" : "text-[1.6rem] md:text-[1.75rem]";
  const disc = size === "sm" ? "size-[1.15rem]" : size === "lg" ? "size-[1.45rem] md:size-[1.72rem]" : "size-[1.45rem] md:size-[1.6rem]";
  const icon = size === "sm" ? "size-2.5" : size === "lg" ? "size-3.5 md:size-4" : "size-3.5";
  if (variant === "mark") {
    return (
      <span role="img" aria-label="GHOR" className="inline-grid size-9 place-items-center rounded-full bg-primary text-white">
        <Home className="size-[18px]" strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="GHOR"
      className={`inline-flex items-center font-wordmark font-extrabold leading-none tracking-[-0.03em] ${text} ${tone === "white" ? "text-white" : "text-navy"}`}
    >
      GH
      <span className={`mx-[0.04em] inline-grid place-items-center rounded-full bg-primary text-white ${disc}`}>
        <Home className={icon} strokeWidth={2.75} aria-hidden="true" />
      </span>
      R
    </span>
  );
}

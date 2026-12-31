import type { Risk } from "@/lib/review-flags";

const styles = {
  unchecked: { label: "Not checked yet", className: "border border-line text-muted" },
  low: { label: "Low risk", className: "bg-leaf-soft text-leaf-deep" },
  medium: { label: "Some doubts", className: "bg-marigold-soft text-marigold-ink" },
  high: { label: "High risk", className: "bg-clay-soft text-clay" },
};

/** For staff only. It helps a moderator decide where to look, not what to decide. */
export function RiskPill({ risk, isChecked }: { risk: Risk; isChecked: boolean }) {
  // Metadata alone can raise doubts, but only a finished check can call something low risk.
  const { label, className } =
    styles[risk.level === "low" && !isChecked ? "unchecked" : risk.level];
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}

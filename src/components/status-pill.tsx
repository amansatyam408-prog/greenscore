const styles = {
  pending: { label: "Pending", className: "bg-marigold-soft text-marigold-ink" },
  needsPhotos: { label: "Needs photos", className: "border border-clay text-clay" },
  approved: { label: "Approved", className: "bg-leaf-soft text-leaf-deep" },
  appealed: { label: "Appealed", className: "border border-marigold-ink text-marigold-ink" },
  rejected: { label: "Rejected", className: "bg-clay-soft text-clay" },
};

export function StatusPill({ status }: { status: keyof typeof styles }) {
  const { label, className } = styles[status];
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${className}`}>{label}</span>
  );
}

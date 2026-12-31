export default function Loading() {
  return (
    <div role="status" className="animate-pulse">
      <span className="sr-only">Loading</span>
      <div className="h-10 w-56 rounded-control bg-ink/10" />
      <div className="mt-8 h-48 rounded-panel bg-ink/5" />
      <div className="mt-4 h-72 rounded-panel bg-ink/5" />
    </div>
  );
}

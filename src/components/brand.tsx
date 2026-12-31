import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 text-white">
      <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
        <path d="M2 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M5 13v5M10 8v10M15 2v16"
          stroke="var(--color-marigold)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-2xl heading">GreenScore</span>
    </Link>
  );
}

import type { Route } from "next";
import Link from "next/link";

export function FilterLinks({
  label,
  options,
}: {
  label: string;
  options: { label: string; href: Route; isActive: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-2">
      {options.map((option) => (
        <Link
          key={option.href}
          href={option.href}
          aria-current={option.isActive ? "true" : undefined}
          className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-4 font-medium hover:border-leaf aria-[current=true]:border-leaf aria-[current=true]:bg-leaf aria-[current=true]:text-white"
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <h1 className="text-5xl heading">Page not found</h1>
        <p className="mt-3 text-muted">
          The link may be wrong, or you may not have access to this page.
        </p>
        <Link href="/" className={buttonClass("primary", "mt-6")}>
          Go to the home page
        </Link>
      </div>
    </main>
  );
}

"use client";

import { useEffect } from "react";
import "./globals.css";

/** Shown when even the page frame fails, so it can't rely on anything else in the app. */
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error]);

  return (
    <html lang="en">
      <body className="grid place-items-center px-4 text-center">
        <title>GreenScore didn&apos;t load</title>
        <main>
          <h1 className="text-4xl heading">GreenScore didn&apos;t load</h1>
          <p className="mt-3 text-muted">Something failed on our side. Your data is safe.</p>
          <button
            type="button"
            className="mt-6 font-semibold text-leaf underline"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

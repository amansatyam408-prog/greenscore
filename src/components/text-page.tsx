import type { ReactNode } from "react";
import { formatDate } from "@/lib/dates";
import { env } from "@/lib/env";

export type TextSection = { title: string; items: ReactNode[] };

/** A page of plain rules, such as the terms. */
export function TextPage({
  title,
  intro,
  updatedOn,
  sections,
}: {
  title: string;
  intro: string;
  updatedOn: string;
  sections: TextSection[];
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-8 lg:py-16">
      <h1 className="text-5xl heading sm:text-6xl">{title}</h1>
      <p className="mt-5 text-lg">{intro}</p>
      <p className="mt-2 text-muted">Last changed on {formatDate(updatedOn)}</p>
      {sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2 className="text-3xl heading">{section.title}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {section.items.map((item, index) => (
              <li key={index} className="py-3">
                {item}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const ISSUES_URL = "https://github.com/amansatyam408-prog/greenscore/issues";

export function ContactLink() {
  return env.CONTACT_EMAIL ? (
    <a href={`mailto:${env.CONTACT_EMAIL}`} className="text-leaf underline">
      {env.CONTACT_EMAIL}
    </a>
  ) : (
    <>
      <a href={ISSUES_URL} className="text-leaf underline">
        the project&apos;s GitHub page
      </a>{" "}
      (it&apos;s public, so leave out personal details)
    </>
  );
}

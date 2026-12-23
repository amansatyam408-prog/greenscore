import Link from "next/link";
import { ActionIcon } from "@/components/action-icon";
import { TierRuler } from "@/components/tier-ruler";
import { buttonClass } from "@/components/ui/button";
import { ACTION_TYPE_DETAILS, ACTION_TYPES } from "@/lib/action-types";
import { formatDate } from "@/lib/dates";
import { getPublicFeed } from "@/server/queries/actions";

const steps = [
  { title: "Do the work", text: "Clean, plant, sort or teach, alone or with your neighbours." },
  { title: "Log it", text: "Add before and after photos and mark the place. You have 30 days." },
  { title: "Get it reviewed", text: "A moderator checks it. Nothing counts before that." },
  { title: "Earn points", text: "Approved work adds to your score and moves you up a tier." },
];

export default async function HomePage() {
  const recentActions = await getPublicFeed({ limit: 4 });

  return (
    <>
      <section className="bg-leaf-deep text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-12 px-4 pt-10 pb-16 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-24">
          <div>
            <h1 className="text-[3.1rem] leading-[0.95] heading sm:text-8xl">
              <span className="block">Clean a street.</span>{" "}
              <span className="block">Plant a tree.</span>{" "}
              <span className="block">Get it on record.</span>
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg text-white/85">
              GreenScore keeps a reviewed record of the work citizens do for their neighbourhood,
              and turns it into points anyone can trace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login?next=/actions/new"
                className={buttonClass("accent", "min-h-12 px-6 text-lg")}
              >
                Log an action
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-12 items-center rounded-control px-4 text-lg font-semibold underline-offset-4 hover:underline"
              >
                How it works
              </Link>
            </div>
          </div>

          {recentActions.length > 0 && (
            <div className="rounded-panel bg-surface text-ink">
              <h2 className="border-b-2 border-ink px-5 py-3.5 text-xl heading">
                Latest approved actions
              </h2>
              <ul className="divide-y divide-line">
                {recentActions.map((action) => (
                  <li
                    key={action.id}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3.5"
                  >
                    <span className="text-leaf">
                      <ActionIcon type={action.type} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{action.locationName}</p>
                      <p className="truncate text-sm text-muted">
                        {action.authorName}, {formatDate(action.occurredOn)}
                      </p>
                    </div>
                    <span className="text-2xl heading text-leaf figures">+{action.points}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8 lg:py-24">
        <h2 className="text-4xl heading sm:text-5xl">From the street to your score</h2>
        <ol className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-leaf pt-4">
              <span className="text-4xl heading text-leaf figures">{index + 1}</span>
              <h3 className="mt-2 text-2xl heading">{step.title}</h3>
              <p className="mt-1.5 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:py-24">
          <div>
            <h2 className="text-4xl heading sm:text-5xl">What counts</h2>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {ACTION_TYPES.map((type) => (
                <li key={type} className="flex items-center gap-4 py-3.5">
                  <span className="text-leaf">
                    <ActionIcon type={type} className="size-6" />
                  </span>
                  <span className="flex-1 font-semibold">{ACTION_TYPE_DETAILS[type].label}</span>
                  <span className="text-2xl heading figures">
                    {ACTION_TYPE_DETAILS[type].basePoints}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-4xl heading sm:text-5xl">Three tiers to climb</h2>
            <p className="mt-4 max-w-[48ch] text-muted">
              Everyone starts at Silver. This is what 820 points looks like.
            </p>
            <div className="mt-10">
              <TierRuler points={820} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

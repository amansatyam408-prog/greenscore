import type { Metadata } from "next";
import Link from "next/link";
import { TierBadge } from "@/components/tier-badge";
import { ACTION_TYPE_DETAILS, ACTION_TYPES } from "@/lib/action-types";
import { MAX_ACTION_AGE_DAYS } from "@/lib/drives";
import { APPEAL_WINDOW_DAYS } from "@/lib/review";
import { calculatePoints, TIERS } from "@/lib/scoring";

export const metadata: Metadata = { title: "How it works" };

const rules = [
  {
    title: "Nothing is approved without photos",
    text: "Show the place before and after your work. An awareness drive needs one photo of the session.",
  },
  {
    title: "Software checks, people decide",
    text: "A program looks for copied photos, before and after photos of different places, and photos that don't fit the action. It points these out to a moderator and never decides.",
  },
  {
    title: "Location isn't proof",
    text: "A phone's location can be faked, so it supports a claim and never settles one.",
  },
  {
    title: "Your exact spot stays private",
    text: "Moderators see the pin you placed. Everyone else sees it to within about 100 metres.",
  },
  {
    title: "Points come after approval",
    text: "Pending and rejected actions add nothing to a score.",
  },
  {
    title: "A rejection always has a reason",
    text: `You can appeal once within ${APPEAL_WINDOW_DAYS} days, and a different moderator decides.`,
  },
  {
    title: "Nobody reviews their own work",
    text: "That includes moderators and admins. Every decision is recorded with who made it.",
  },
  {
    title: "A drive is logged once",
    text: "The organiser adds the photos and marks who came. A moderator sees that list, and everyone on it gets the same points.",
  },
  {
    title: "Every point can be traced",
    text: "A score is the sum of approved actions, and each one keeps its own record.",
  },
  {
    title: `Log within ${MAX_ACTION_AGE_DAYS} days`,
    text: "Older work is too hard to check fairly.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-8 lg:py-20">
      <h1 className="text-5xl heading sm:text-6xl">How it works</h1>
      <p className="mt-4 max-w-[58ch] text-lg text-muted">
        The same rules apply to everyone, and they&apos;re all on this page.
      </p>

      <h2 className="mt-14 text-3xl heading">Rules</h2>
      <dl className="mt-4 divide-y divide-line border-y border-line">
        {rules.map((rule) => (
          <div key={rule.title} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[18rem_1fr]">
            <dt className="font-semibold">{rule.title}</dt>
            <dd className="text-muted">{rule.text}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-14 text-3xl heading">Points</h2>
      <p className="mt-2 max-w-[58ch] text-muted">
        Working with at least one other person adds 15%. Bigger groups don&apos;t earn more, so
        there&apos;s nothing to gain by inflating the number.
      </p>
      <table className="mt-4 w-full border-y border-line text-left">
        <thead className="text-sm text-muted">
          <tr>
            <th scope="col" className="py-3 font-medium">
              Action
            </th>
            <th scope="col" className="py-3 text-right font-medium">
              Alone
            </th>
            <th scope="col" className="py-3 text-right font-medium">
              In a group
            </th>
          </tr>
        </thead>
        <tbody>
          {ACTION_TYPES.map((type) => (
            <tr key={type} className="border-t border-line">
              <th scope="row" className="py-3.5 pr-4 font-semibold">
                {ACTION_TYPE_DETAILS[type].label}
                <span className="block text-sm font-normal text-muted">
                  {ACTION_TYPE_DETAILS[type].description}
                </span>
              </th>
              <td className="text-right text-2xl heading figures">
                {calculatePoints({ type, participants: 1 }).total}
              </td>
              <td className="pl-4 text-right text-2xl heading text-leaf figures">
                {calculatePoints({ type, participants: 2 }).total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-14 text-3xl heading">Tiers</h2>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {TIERS.map((tier) => (
          <li key={tier.id} className="flex justify-between py-3.5 text-lg">
            <TierBadge tier={tier} />
            <span className="text-muted figures">
              from {tier.minPoints.toLocaleString("en-IN")} points
            </span>
          </li>
        ))}
      </ul>

      <h2 className="mt-14 text-3xl heading">Certificates and rewards</h2>
      <p className="mt-2 max-w-[58ch] text-muted">
        You can make a certificate for every approved action and for each tier you reach. Its QR
        code opens a page where anyone can{" "}
        <Link href="/verify" className="font-semibold text-leaf underline">
          check that it&apos;s real
        </Link>
        . Tiers also unlock rewards. Claiming one doesn&apos;t use up points. Until a partner agrees
        to give something, the rewards are samples and marked that way.
      </p>
    </div>
  );
}

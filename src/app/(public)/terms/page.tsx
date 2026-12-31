import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, TextPage, type TextSection } from "@/components/text-page";

export const metadata: Metadata = { title: "Terms" };

const sections: TextSection[] = [
  {
    title: "Your account",
    items: [
      "You must be 18 or older.",
      "Use your own account and keep your sign-in details to yourself.",
    ],
  },
  {
    title: "What you send in",
    items: [
      "Log only work you really did, with photos taken there.",
      "Don't show people who didn't agree to it, and don't show children's faces, number plates or documents.",
      "Your photos stay yours. You let GreenScore store them and show them as the privacy notice describes, until you delete them.",
      "Admins can remove actions that break these rules, along with their points.",
    ],
  },
  {
    title: "Staying safe",
    items: [
      "You take part in clean-ups and drives at your own risk. GreenScore doesn't supervise them.",
      "Don't touch medical or chemical waste, and don't enter private land, roads or water without permission.",
    ],
  },
  {
    title: "Points, rewards and certificates",
    items: [
      <>
        <Link href="/how-it-works" className="text-leaf underline">
          Rules and points
        </Link>{" "}
        explains how actions are reviewed.
      </>,
      "Points can't be bought, sold or exchanged for money. A reward marked as a sample has no value.",
      "A certificate shows what GreenScore reviewed. It isn't a government document or proof of identity.",
    ],
  },
  {
    title: "The service",
    items: [
      "GreenScore is an independent project, free to use. It can change or stop, and we can't promise that it always works.",
      <>
        To report a problem, contact <ContactLink />.
      </>,
    ],
  },
];

export default function TermsPage() {
  return (
    <TextPage
      title="Terms"
      intro="The rules for using GreenScore."
      updatedOn="2026-12-23"
      sections={sections}
    />
  );
}

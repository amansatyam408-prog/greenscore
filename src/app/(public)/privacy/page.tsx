import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, TextPage, type TextSection } from "@/components/text-page";

export const metadata: Metadata = { title: "Privacy" };

const sections: TextSection[] = [
  {
    title: "What we store, and why",
    items: [
      "Your name, email, city and sign-in method, to run your account and the city rankings. Passwords are stored scrambled, so nobody can read them. If you use Google, it sends us your name, email and an account number.",
      "The actions and drives you add: what you did, where, when and with how many people. Moderators need this to review your work.",
      "Your photos, with the date and location saved inside them, to check that they match the action. Other hidden details, such as the phone model, are removed.",
      "Your phone's location, only when you tap the button to use it.",
      "Your points, certificates, rewards, and the drives you joined.",
      "Your IP address and browser name for each sign-in, to protect accounts and block repeated password guesses.",
    ],
  },
  {
    title: "Who can see it",
    items: [
      "Everyone, without an account: the place, date, points and your name for the latest approved actions on the home page.",
      "Signed-in members: your approved actions with their photos, the place to within about 100 metres, and your name, city and points on the leaderboard. Turn off your public name in your profile to become “Private citizen”.",
      "Moderators and admins: everything you send in, including the exact place. Admins also see your email.",
      "The organiser of a drive you join: your name.",
      "Anyone with the code of a certificate you make: the name, action and points on it.",
    ],
  },
  {
    title: "Software checks",
    items: [
      "A program compares photos to find copies and photos that don't fit the action. It runs on our own server, and your photos aren't used to train it.",
      "It only gives hints to moderators. A person makes every decision, and you can appeal a rejection once.",
    ],
  },
  {
    title: "Companies that process data for us",
    items: [
      "Vercel runs the website and Neon stores the database and photos. Both keep it in Singapore, and Vercel also keeps short-lived logs of requests.",
      "OpenStreetMap sends the map images, so it sees your IP address when you open a map.",
      "Google handles your sign-in if you choose it.",
      "We don't sell data, show ads or use tracking. The only cookies are the ones that sign you in.",
    ],
  },
  {
    title: "How long we keep it",
    items: [
      "Until you delete it. A sign-in ends after seven days without a visit, and its IP address is removed soon after.",
      "Deleting your account removes your data and photos straight away. If other people earned points on a drive you organised, its title, place, date and number of people stay without your name.",
      "Our database host can keep deleted records for a short time, to recover from failures.",
    ],
  },
  {
    title: "Your choices",
    items: [
      <>
        In your{" "}
        <Link href="/profile" className="text-leaf underline">
          profile
        </Link>{" "}
        you can correct your details, download your data, or delete your account. Deleting it also
        withdraws your consent.
      </>,
      <>
        For questions, complaints, or a photo that shows you, contact <ContactLink />.
      </>,
      "If our answer doesn't settle it, you can complain to the Data Protection Board of India.",
      "GreenScore is for people aged 18 or older.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <TextPage
      title="Privacy notice"
      intro="What GreenScore knows about you, who sees it, and how to remove it."
      updatedOn="2026-12-23"
      sections={sections}
    />
  );
}

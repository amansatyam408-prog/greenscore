import "./load-env";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { closeDatabase, db } from "../src/db";
import * as schema from "../src/db/schema";
import type { ActionType } from "../src/lib/action-types";
import { addDays, parseIndiaDateTime, todayInIndia } from "../src/lib/dates";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/demo-accounts";
import { getRequiredPhotos } from "../src/lib/evidence";
import type { ActionStatus } from "../src/lib/review";
import type { Role } from "../src/lib/roles";
import { calculatePoints } from "../src/lib/scoring";
import { getUncheckedActionIds, runPhotoChecks } from "../src/server/checks/run";
import { processImage } from "../src/server/evidence/images";
import { deletePhotoFiles, savePhotoFiles } from "../src/server/evidence/storage";
import { drawSamplePhoto, readSamplePhoto } from "./sample-photo";

const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname)) {
  throw new Error("Seeding replaces all data, so it only runs against a local database.");
}

if (process.env.AWS_ENDPOINT_URL_S3) {
  throw new Error("Seeding writes sample photos, so unset AWS_ENDPOINT_URL_S3 first.");
}

/** Left incomplete to show what a citizen sees when photos are missing. */
const PLACE_WITHOUT_PHOTOS = "Rajendra Nagar park";

/**
 * Realistic photos for the actions that can be reviewed, so the photo checks have something to
 * look at. The second lake cleanup reuses the first one's photos, as a cheat would.
 */
const PHOTOS_OF_PLACE: Record<string, { name: string; isAltered?: boolean }> = {
  "Pipliyapala Lake": { name: "lake" },
  "Sirpur Lake": { name: "lake", isAltered: true },
  "Magadh University campus": { name: "campus" },
  "Bodhgaya market": { name: "market" },
};

type SeedAction = [
  email: string,
  type: ActionType,
  status: ActionStatus,
  daysAgo: number,
  participants: number,
  locationName: string,
  coordinates: [latitude: number, longitude: number],
  description: string,
];

const people: { name: string; email: string; role: Role; city: string; isPublic?: boolean }[] = [
  ...DEMO_ACCOUNTS,
  { name: "Ravi Prasad", email: "ravi@greenscore.test", role: "citizen", city: "Patna" },
  { name: "Meera Iyer", email: "meera@greenscore.test", role: "citizen", city: "Indore" },
  { name: "Sana Khatoon", email: "sana@greenscore.test", role: "citizen", city: "Gaya" },
  {
    name: "Vikram Singh",
    email: "vikram@greenscore.test",
    role: "citizen",
    city: "Patna",
    isPublic: false,
  },
];

const actions: SeedAction[] = [
  [
    "citizen@greenscore.test",
    "community_cleanup",
    "approved",
    24,
    9,
    "Gandhi Ghat",
    [25.6207, 85.1725],
    "Collected plastic wrappers and bottles from the ghat steps after the evening aarti.",
  ],
  [
    "citizen@greenscore.test",
    "tree_planting",
    "approved",
    17,
    6,
    "Eco Park, Gate 2",
    [25.601, 85.1],
    "Planted 12 neem and jamun saplings along the inner walking path with tree guards.",
  ],
  [
    "citizen@greenscore.test",
    "waste_segregation",
    "approved",
    9,
    3,
    "Kankarbagh, Road 11",
    [25.5941, 85.155],
    "Set up separate wet and dry bins for our lane and labelled them in Hindi.",
  ],
  [
    "citizen@greenscore.test",
    "awareness_drive",
    "rejected",
    6,
    1,
    "Boring Road",
    [25.616, 85.113],
    "Spoke to a few shopkeepers about using less plastic packaging.",
  ],
  [
    "citizen@greenscore.test",
    "community_cleanup",
    "pending",
    1,
    4,
    "Rajendra Nagar park",
    [25.605, 85.163],
    "Cleared broken glass and food packets from the children's play area.",
  ],
  [
    "ravi@greenscore.test",
    "community_cleanup",
    "approved",
    21,
    14,
    "Digha Ghat",
    [25.648, 85.094],
    "Removed about eight sacks of puja waste and plastic from the river bank.",
  ],
  [
    "ravi@greenscore.test",
    "tree_planting",
    "approved",
    12,
    2,
    "Patna College grounds",
    [25.62, 85.166],
    "Watered and mulched thirty young trees planted during the monsoon.",
  ],
  [
    "ravi@greenscore.test",
    "water_conservation",
    "approved",
    5,
    5,
    "Anisabad",
    [25.581, 85.101],
    "Repaired two leaking public taps and cleaned the drain around them.",
  ],
  [
    "ravi@greenscore.test",
    "community_cleanup",
    "approved",
    3,
    11,
    "Digha Ghat",
    [25.648, 85.094],
    "Second weekend cleanup, focused on thermocol plates near the parking area.",
  ],
  [
    "meera@greenscore.test",
    "waste_segregation",
    "approved",
    19,
    22,
    "Vijay Nagar",
    [22.753, 75.894],
    "Ran a door-to-door segregation round with volunteers across four buildings.",
  ],
  [
    "meera@greenscore.test",
    "awareness_drive",
    "approved",
    8,
    40,
    "Government School, Palasia",
    [22.724, 75.886],
    "Taught two classes how to compost kitchen waste using a clay pot.",
  ],
  [
    "meera@greenscore.test",
    "community_cleanup",
    "pending",
    2,
    16,
    "Pipliyapala Lake",
    [22.675, 75.858],
    "Picked up litter from the lake walking track with a morning walkers' group.",
  ],
  [
    "vikram@greenscore.test",
    "community_cleanup",
    "pending",
    1,
    12,
    "Sirpur Lake",
    [22.702, 75.815],
    "Cleaned the whole lakeside path with friends and filled several sacks.",
  ],
  [
    "sana@greenscore.test",
    "water_conservation",
    "approved",
    14,
    7,
    "Phalgu riverside",
    [24.792, 85.011],
    "Cleared silt from a rainwater recharge pit before the winter showers.",
  ],
  [
    "sana@greenscore.test",
    "waste_segregation",
    "appealed",
    7,
    5,
    "Bodhgaya market",
    [24.696, 84.991],
    "Placed marked bins outside twelve tea stalls and showed the owners how to sort.",
  ],
  [
    "sana@greenscore.test",
    "tree_planting",
    "pending",
    1,
    1,
    "Magadh University campus",
    [24.7, 84.98],
    "Planted five guava saplings behind the library and fenced them with bamboo.",
  ],
  [
    "vikram@greenscore.test",
    "tree_planting",
    "approved",
    11,
    3,
    "Ashiana Nagar",
    [25.611, 85.072],
    "Replaced four dead roadside saplings and added fresh soil and supports.",
  ],
];

const drives: (Pick<
  typeof schema.drive.$inferInsert,
  "type" | "title" | "description" | "locationName" | "city" | "latitude" | "longitude" | "capacity"
> & { organiser: string; joined: string[]; startsIn: number })[] = [
  {
    organiser: "citizen@greenscore.test",
    joined: ["ravi@greenscore.test", "vikram@greenscore.test", "moderator@greenscore.test"],
    startsIn: -2,
    type: "community_cleanup",
    title: "Kali Ghat morning cleanup",
    description: "We clear the steps and the path to the road. Gloves and sacks are there.",
    locationName: "Kali Ghat",
    city: "Patna",
    latitude: 25.6215,
    longitude: 85.1689,
  },
  {
    organiser: "ravi@greenscore.test",
    joined: ["citizen@greenscore.test"],
    startsIn: 4,
    type: "tree_planting",
    title: "Plant along the Digha canal",
    description:
      "Twenty saplings are ready. Bring water and a hat.\nMeet at the blue gate, I'll be in a green cap.",
    locationName: "Digha canal road, blue gate",
    city: "Patna",
    latitude: 25.6441,
    longitude: 85.0987,
    capacity: 20,
  },
  {
    organiser: "meera@greenscore.test",
    joined: ["sana@greenscore.test"],
    startsIn: 9,
    type: "waste_segregation",
    title: "Sort waste with Vijay Nagar",
    description: "We go door to door and help each home set up two bins.",
    locationName: "Vijay Nagar square",
    city: "Indore",
    latitude: 22.7533,
    longitude: 75.8937,
    capacity: 1,
  },
];

try {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const today = todayInIndia();

  const oldPhotos = await db
    .select({ storageKey: schema.evidencePhoto.storageKey })
    .from(schema.evidencePhoto);

  await db.transaction(async (tx) => {
    await tx.delete(schema.auditLog);
    await tx.update(schema.reward).set({ isHidden: false });
    await tx.delete(schema.reward).where(eq(schema.reward.isSample, false));
    await tx.delete(schema.user);

    const userIds = new Map<string, string>();
    for (const person of people) {
      const id = randomUUID();
      userIds.set(person.email, id);
      await tx.insert(schema.user).values({ id, emailVerified: true, ...person });
      await tx.insert(schema.account).values({
        id: randomUUID(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: passwordHash,
      });
    }

    for (const [index, seedAction] of actions.entries()) {
      const [email, type, status, daysAgo, participants, locationName, coordinates, description] =
        seedAction;
      const [latitude, longitude] = coordinates;
      const userId = userIds.get(email)!;
      const occurredOn = addDays(today, -daysAgo);
      const [action] = await tx
        .insert(schema.ecoAction)
        .values({
          userId,
          type,
          status,
          participants,
          locationName,
          latitude,
          longitude,
          locationSource: "map",
          description,
          occurredOn,
          createdAt: new Date(`${occurredOn}T12:00:00Z`),
        })
        .returning({ id: schema.ecoAction.id });

      if (locationName !== PLACE_WITHOUT_PHOTOS) {
        const samplePhoto = PHOTOS_OF_PLACE[locationName];
        for (const kind of getRequiredPhotos(type)) {
          const image = await processImage(
            samplePhoto
              ? await readSamplePhoto(samplePhoto.name, kind, samplePhoto.isAltered)
              : await drawSamplePhoto(type, kind, index),
          );
          const storageKey = `evidence/${randomUUID()}`;
          await savePhotoFiles(storageKey, image);
          await tx.insert(schema.evidencePhoto).values({
            actionId: action!.id,
            kind,
            storageKey,
            sha256: image.sha256,
            width: image.width,
            height: image.height,
            takenAt: new Date(`${occurredOn}T${kind === "before" ? "02:10" : "04:45"}:00Z`),
            latitude: latitude + 0.0002,
            longitude: longitude - 0.0001,
            createdAt: new Date(`${occurredOn}T12:00:00Z`),
          });
        }
      }

      if (status !== "pending") {
        const isApproved = status === "approved";
        const decidedAt = new Date(`${addDays(occurredOn, 1)}T09:30:00Z`);
        await tx.insert(schema.reviewDecision).values({
          actionId: action!.id,
          reviewerId: userIds.get("moderator@greenscore.test")!,
          outcome: isApproved ? "approved" : "rejected",
          reason: isApproved ? null : "photos_unclear",
          note: isApproved ? "" : "I can't tell from the photo what was done or who took part.",
          createdAt: decidedAt,
        });
        if (status === "appealed") {
          await tx.insert(schema.appeal).values({
            actionId: action!.id,
            message: "The bins are on the left of the second photo, with green and blue lids.",
            createdAt: new Date(decidedAt.getTime() + 60 * 60 * 1000),
          });
        }
      }

      if (status === "approved") {
        await tx.insert(schema.pointEntry).values({
          userId,
          actionId: action!.id,
          points: calculatePoints({ type, participants }).total,
          // Reviewed the next day. Without this, everything would count for this month.
          createdAt: new Date(`${addDays(occurredOn, 1)}T03:30:00Z`),
        });
      }
    }

    for (const { organiser, joined, startsIn, title, ...details } of drives) {
      const date = addDays(today, startsIn);
      const [drive] = await tx
        .insert(schema.drive)
        .values({
          ...details,
          title,
          organiserId: userIds.get(organiser)!,
          startsAt: parseIndiaDateTime(date, "07:00"),
          endsAt: parseIndiaDateTime(date, "09:00"),
        })
        .returning({ id: schema.drive.id });
      for (const email of joined) {
        await tx
          .insert(schema.driveParticipant)
          .values({ driveId: drive!.id, userId: userIds.get(email)! });
      }
    }
  });

  await deletePhotoFiles(oldPhotos.map((photo) => photo.storageKey));
  for (const actionId of await getUncheckedActionIds()) await runPhotoChecks(actionId);
  console.log(
    `Seeded ${people.length} people, ${actions.length} actions and ${drives.length} drives.`,
  );
} finally {
  await closeDatabase();
}

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, db } from "@/db";
import {
  certificate,
  drive,
  driveParticipant,
  ecoAction,
  evidencePhoto,
  pointEntry,
  reviewDecision,
  user,
} from "@/db/schema";
import { FORMER_MEMBER_ID } from "@/lib/account";
import type { Role } from "@/lib/roles";
import { deleteAccount } from "@/server/account/delete";
import { getAccountExport } from "@/server/account/export";
import { readPhotoFile, savePhotoFiles } from "@/server/evidence/storage";
import { getPublicFeed } from "@/server/queries/actions";

beforeEach(async () => {
  await db.delete(user);
});
afterAll(closeDatabase);

async function addUser(name: string, role: Role = "citizen") {
  const id = randomUUID();
  await db.insert(user).values({ id, name, email: `${id}@greenscore.test`, role });
  return id;
}

/** An approved action with one stored photo. */
async function addAction(userId: string, { driveId, earners = [userId] }: ActionOptions = {}) {
  const [action] = await db
    .insert(ecoAction)
    .values({
      userId,
      driveId,
      type: "community_cleanup",
      status: "approved",
      description: "Asha cleaned the ghat with her neighbours",
      locationName: "Gandhi Ghat",
      occurredOn: "2026-12-01",
      participants: 5,
    })
    .returning();
  const storageKey = `evidence/test-${randomUUID()}`;
  await savePhotoFiles(storageKey, { full: Buffer.from("full"), thumbnail: Buffer.from("small") });
  await db.insert(evidencePhoto).values({
    actionId: action!.id,
    kind: "after",
    storageKey,
    sha256: storageKey,
    width: 1,
    height: 1,
  });
  await db
    .insert(pointEntry)
    .values(earners.map((earner) => ({ userId: earner, actionId: action!.id, points: 57 })));
  return { id: action!.id, storageKey };
}
type ActionOptions = { driveId?: string; earners?: string[] };

async function addDrive(organiserId: string, joinedBy: string[]) {
  const [row] = await db
    .insert(drive)
    .values({
      organiserId,
      type: "community_cleanup",
      title: "Ghat morning",
      description: "Call Asha on arrival",
      locationName: "Gandhi Ghat",
      city: "Patna",
      latitude: 25.62,
      longitude: 85.17,
      startsAt: new Date("2026-12-01T02:00:00Z"),
      endsAt: new Date("2026-12-01T04:00:00Z"),
    })
    .returning();
  if (joinedBy.length > 0) {
    await db
      .insert(driveParticipant)
      .values(joinedBy.map((userId) => ({ driveId: row!.id, userId, attended: true })));
  }
  return row!.id;
}

const findAction = (id: string) => db.query.ecoAction.findFirst({ where: eq(ecoAction.id, id) });
const findDrive = (id: string) => db.query.drive.findFirst({ where: eq(drive.id, id) });

describe("deleteAccount", () => {
  it("removes a person's own actions, points and photo files", async () => {
    const asha = await addUser("Asha");
    const action = await addAction(asha);

    expect(await deleteAccount(asha)).toBeNull();

    expect(await findAction(action.id)).toBeUndefined();
    expect(await db.select().from(pointEntry)).toEqual([]);
    expect(await db.select().from(user)).toEqual([]);
    expect(await readPhotoFile(action.storageKey, "full")).toBeNull();
    expect(await readPhotoFile(action.storageKey, "thumbnail")).toBeNull();
  });

  it("keeps other people's points and certificates from a shared drive", async () => {
    const asha = await addUser("Asha");
    const ravi = await addUser("Ravi");
    const driveId = await addDrive(asha, [ravi]);
    const action = await addAction(asha, { driveId, earners: [asha, ravi] });
    await db.insert(certificate).values({
      userId: ravi,
      actionId: action.id,
      code: "TEST",
      holderName: "Ravi",
      points: 57,
      actionCount: 1,
    });

    expect(await deleteAccount(asha)).toBeNull();

    const points = await db.select().from(pointEntry);
    expect(points).toHaveLength(1);
    expect(points[0]).toMatchObject({ userId: ravi, points: 57 });
    expect(await db.select().from(certificate)).toHaveLength(1);

    // What stays can't be traced to the person who left.
    const kept = await findAction(action.id);
    expect(kept?.userId).toBe(FORMER_MEMBER_ID);
    expect(kept?.description).not.toContain("Asha");
    expect((await findDrive(driveId))?.description).not.toContain("Asha");
    expect((await findDrive(driveId))?.cancelledAt).toBeNull();
    expect(await db.select().from(evidencePhoto)).toEqual([]);
    expect(await readPhotoFile(action.storageKey, "full")).toBeNull();

    const [listed] = await getPublicFeed();
    expect(listed).toMatchObject({ authorName: "Former member", points: 57 });
  });

  it("cancels an open drive that others joined, and deletes one that nobody joined", async () => {
    const asha = await addUser("Asha");
    const ravi = await addUser("Ravi");
    const joinedId = await addDrive(asha, [ravi]);
    const emptyId = await addDrive(asha, []);

    await deleteAccount(asha);

    expect((await findDrive(joinedId))?.cancelledAt).toBeInstanceOf(Date);
    expect(await findDrive(emptyId)).toBeUndefined();
  });

  it("keeps decisions by a moderator who leaves", async () => {
    const asha = await addUser("Asha");
    const moderator = await addUser("Meera", "moderator");
    const action = await addAction(asha);
    await db
      .insert(reviewDecision)
      .values({ actionId: action.id, reviewerId: moderator, outcome: "approved" });

    await deleteAccount(moderator);

    const [decision] = await db.select().from(reviewDecision);
    expect(decision).toMatchObject({ outcome: "approved", reviewerId: null });
  });

  it("never lets the last admin go, even when two leave at once", async () => {
    const admins = [await addUser("One", "admin"), await addUser("Two", "admin")];
    const results = await Promise.all(admins.map(deleteAccount));

    expect(results.filter((problem) => problem === null)).toHaveLength(1);
    expect(await db.select().from(user)).toHaveLength(1);
  });
});

describe("getAccountExport", () => {
  it("has the person's own records and nobody else's", async () => {
    const asha = await addUser("Asha");
    const ravi = await addUser("Ravi");
    const own = await addAction(asha);
    await addAction(ravi);
    await addDrive(asha, [ravi]);

    const data = await getAccountExport(asha);

    expect(data.actions.map((action) => action.id)).toEqual([own.id]);
    expect(data.points).toHaveLength(1);
    expect(data.organisedDrives).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("Ravi");
    expect(JSON.stringify(data)).not.toContain(own.storageKey);
  });
});

import { before, after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
  writeBatch,
  arrayUnion,
} from "firebase/firestore";

let env;
const code = "A".repeat(32),
  fresh = "B".repeat(32);
const user = (id) =>
  env.authenticatedContext(id, { email: `${id}@example.test` }).firestore();
const member = (role) => ({
  role,
  email: "person@example.test",
  displayName: "Test member",
  joinedAt: serverTimestamp(),
});
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-plately-rules",
    firestore: {
      host: "127.0.0.1",
      port: 8089,
      rules: readFileSync(
        new URL("../firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
});
after(async () => {
  await env?.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "families", "kitchen"), {
      name: "Private kitchen",
      ownerId: "owner",
      inviteCode: code,
      createdAt: new Date(),
      members: {
        owner: {
          role: "owner",
          email: "owner@example.test",
          displayName: "Owner",
          joinedAt: new Date(),
        },
      },
    });
    await setDoc(doc(db, "familyInvites", code), { familyId: "kitchen" });
    await setDoc(doc(db, "families", "kitchen", "meals", "recipe"), {
      name: "Private recipe",
    });
    await setDoc(doc(db, "families", "kitchen", "dayPlans", "2026-12-26"), {
      date: "2026-12-26",
    });
    await setDoc(doc(db, "families", "kitchen", "groceryList", "item"), {
      name: "Private groceries",
    });
  });
});

function join(db, uid, proof = code, extra = {}) {
  const batch = writeBatch(db);
  batch.set(
    doc(db, "families", "kitchen"),
    { members: { [uid]: member("member") }, ...extra },
    { merge: true },
  );
  batch.set(
    doc(db, "users", uid),
    {
      familyIds: arrayUnion("kitchen"),
      joinRequest: {
        familyId: "kitchen",
        code: proof,
        requestedAt: serverTimestamp(),
      },
    },
    { merge: true },
  );
  return batch.commit();
}
test("outsiders and guests cannot read private family metadata or nested data", async () => {
  for (const db of [
    user("outsider"),
    env.unauthenticatedContext().firestore(),
  ]) {
    for (const path of [
      ["families", "kitchen"],
      ["families", "kitchen", "meals", "recipe"],
      ["families", "kitchen", "dayPlans", "2026-12-26"],
      ["families", "kitchen", "groceryList", "item"],
    ])
      await assertFails(getDoc(doc(db, ...path)));
    await assertFails(getDocs(collection(db, "families")));
  }
  await assertSucceeds(
    getDoc(doc(user("owner"), "families", "kitchen", "meals", "recipe")),
  );
});
test("invite lookup is minimal and cannot enumerate invitations", async () => {
  const db = user("new-member");
  const invite = await assertSucceeds(getDoc(doc(db, "familyInvites", code)));
  assert.deepEqual(invite.data(), { familyId: "kitchen" });
  await assertFails(getDocs(collection(db, "familyInvites")));
  await assertFails(
    getDoc(
      doc(env.unauthenticatedContext().firestore(), "familyInvites", code),
    ),
  );
});
test("valid invitation joins atomically and grants actual household access", async () => {
  const db = user("new-member");
  await assertSucceeds(join(db, "new-member"));
  const family = await assertSucceeds(getDoc(doc(db, "families", "kitchen")));
  assert.equal(family.data().members["new-member"].role, "member");
  assert.equal(family.data().members.owner.role, "owner");
  await assertSucceeds(
    setDoc(doc(db, "families", "kitchen", "groceryList", "new"), {
      name: "Apples",
    }),
  );
});
test("profile forgery alone, absent/stale proof, wrong code and extra edits do not grant access", async () => {
  const db = user("outsider");
  await assertSucceeds(
    setDoc(doc(db, "users", "outsider"), { familyIds: ["kitchen"] }),
  );
  await assertFails(getDoc(doc(db, "families", "kitchen")));
  await assertFails(
    setDoc(
      doc(db, "families", "kitchen"),
      { members: { outsider: member("member") } },
      { merge: true },
    ),
  );
  await assertFails(join(db, "outsider", fresh));
  await assertFails(
    join(db, "outsider", code, { name: "Changed by outsider" }),
  );
  await assertSucceeds(
    setDoc(
      doc(db, "users", "outsider"),
      { joinRequest: { familyId: "kitchen", code, requestedAt: new Date(0) } },
      { merge: true },
    ),
  );
  await assertFails(
    setDoc(
      doc(db, "families", "kitchen"),
      { members: { outsider: member("member") } },
      { merge: true },
    ),
  );
});
test("a joining user cannot promote themselves or replace another member", async () => {
  const db = user("outsider");
  const batch = writeBatch(db);
  batch.set(
    doc(db, "families", "kitchen"),
    { members: { outsider: member("owner") } },
    { merge: true },
  );
  batch.set(
    doc(db, "users", "outsider"),
    {
      joinRequest: {
        familyId: "kitchen",
        code,
        requestedAt: serverTimestamp(),
      },
    },
    { merge: true },
  );
  await assertFails(batch.commit());
  await assertFails(
    join(db, "outsider", code, {
      members: { owner: member("member"), outsider: member("member") },
    }),
  );
});
test("owner can rotate invitations; revoked codes and member rotations are rejected", async () => {
  const db = user("owner"),
    batch = writeBatch(db);
  batch.update(doc(db, "families", "kitchen"), { inviteCode: fresh });
  batch.set(doc(db, "familyInvites", fresh), { familyId: "kitchen" });
  await assertSucceeds(batch.commit());
  await assertFails(join(user("outsider"), "outsider", code));
  await assertSucceeds(join(user("outsider"), "outsider", fresh));
  await assertFails(
    updateDoc(doc(user("outsider"), "families", "kitchen"), {
      inviteCode: "C".repeat(32),
    }),
  );
});
test("new kitchen, invitation and owner profile can be created in one batch", async () => {
  const db = user("creator"),
    batch = writeBatch(db);
  batch.set(doc(db, "families", "new"), {
    name: "New kitchen",
    ownerId: "creator",
    createdAt: serverTimestamp(),
    inviteCode: fresh,
    members: { creator: member("owner") },
  });
  batch.set(doc(db, "familyInvites", fresh), { familyId: "new" });
  batch.set(doc(db, "users", "creator"), { familyIds: ["new"] });
  await assertSucceeds(batch.commit());
  await assertFails(
    setDoc(doc(db, "familyInvites", "C".repeat(32)), { familyId: "kitchen" }),
  );
});
test("legacy kitchen members retain access and owner can replace its short invitation", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "families", "kitchen"), {
      inviteCode: "OLD12345",
    });
  });
  await assertSucceeds(getDoc(doc(user("owner"), "families", "kitchen")));
  const db = user("owner"),
    batch = writeBatch(db);
  batch.update(doc(db, "families", "kitchen"), { inviteCode: fresh });
  batch.set(doc(db, "familyInvites", fresh), { familyId: "kitchen" });
  await assertSucceeds(batch.commit());
  await assertSucceeds(join(user("guest"), "guest", fresh));
});

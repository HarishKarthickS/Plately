import type { User } from "firebase/auth";
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";

type KitchenUser = Pick<User, "uid" | "email" | "displayName">;
const newCode = () => crypto.randomUUID().replaceAll("-", "").toUpperCase();

function member(user: KitchenUser, role: "owner" | "member") {
  return {
    role,
    joinedAt: serverTimestamp(),
    email: user.email ?? null,
    displayName: user.displayName || (role === "owner" ? "Owner" : "Member"),
  };
}

/** Family, private profile pointer and minimal invite index are committed together. */
export async function createKitchen(name: string, user: KitchenUser) {
  const clean = name.trim();
  if (!clean || clean.length > 80)
    throw new Error("Use a kitchen name between 1 and 80 characters.");
  const family = doc(collection(db, "families"));
  const code = newCode();
  const batch = writeBatch(db);
  batch.set(family, {
    name: clean,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    inviteCode: code,
    members: { [user.uid]: member(user, "owner") },
  });
  batch.set(doc(db, "familyInvites", code), { familyId: family.id });
  batch.set(
    doc(db, "users", user.uid),
    { familyIds: arrayUnion(family.id) },
    { merge: true },
  );
  await batch.commit();
  return family.id;
}

/** Invite lookup reveals only a family ID. Private family reads require membership. */
export async function joinKitchen(value: string, user: KitchenUser) {
  const code = value.trim().toUpperCase();
  if (!/^[A-F0-9]{32}$/.test(code))
    throw new Error(
      "Ask the kitchen owner for a fresh 32-character invite code from Settings.",
    );
  const invite = await getDoc(doc(db, "familyInvites", code));
  if (!invite.exists())
    throw new Error(
      "Invalid invite code. Ask the kitchen owner for a new one.",
    );
  const familyId: unknown = invite.data().familyId;
  if (typeof familyId !== "string" || !familyId || familyId.includes("/"))
    throw new Error(
      "This invite is invalid. Ask the kitchen owner for a new one.",
    );
  const family = doc(db, "families", familyId);
  // Existing members may revisit an invitation, including an owner. Preserve their role.
  let alreadyMember = false;
  try {
    const current = await getDoc(family);
    alreadyMember = Boolean(
      current.exists() && current.data().members?.[user.uid],
    );
  } catch (error) {
    if ((error as { code?: string }).code !== "permission-denied") throw error;
  }
  const batch = writeBatch(db);
  if (!alreadyMember)
    batch.set(
      family,
      { members: { [user.uid]: member(user, "member") } },
      { merge: true },
    );
  batch.set(
    doc(db, "users", user.uid),
    {
      familyIds: arrayUnion(familyId),
      ...(!alreadyMember
        ? { joinRequest: { familyId, code, requestedAt: serverTimestamp() } }
        : {}),
    },
    { merge: true },
  );
  await batch.commit();
  return familyId;
}

/** Rotating the family's active code revokes earlier invites, even if their index remains. */
export async function rotateKitchenInvite(familyId: string) {
  const code = newCode();
  const batch = writeBatch(db);
  batch.update(doc(db, "families", familyId), { inviteCode: code });
  batch.set(doc(db, "familyInvites", code), { familyId });
  await batch.commit();
  return code;
}

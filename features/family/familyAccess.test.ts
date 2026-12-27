import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  set: vi.fn(),
  update: vi.fn(),
  commit: vi.fn(),
  getDoc: vi.fn(),
}));
vi.mock("@/lib/firebase/config", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (...args: unknown[]) => {
    const path =
      args.length === 1 ? "families/new-kitchen" : args.slice(1).join("/");
    return { path, id: String(path).split("/").at(-1) };
  },
  arrayUnion: (id: string) => ({ union: id }),
  serverTimestamp: () => "server-time",
  getDoc: mocks.getDoc,
  writeBatch: () => ({
    set: mocks.set,
    update: mocks.update,
    commit: mocks.commit,
  }),
}));
import {
  createKitchen,
  joinKitchen,
  rotateKitchenInvite,
} from "./familyAccess";
const user = {
  uid: "member",
  email: "member@example.test",
  displayName: "Member",
};
const code = "A".repeat(32);

describe("private kitchen membership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.commit.mockResolvedValue(undefined);
  });
  it("creates kitchen, minimal invitation and profile in one successful commit", async () => {
    expect(await createKitchen("  Our kitchen  ", user)).toBe("new-kitchen");
    expect(mocks.set).toHaveBeenCalledTimes(3);
    expect(mocks.set.mock.calls[0][1]).toMatchObject({
      name: "Our kitchen",
      ownerId: "member",
    });
    expect(mocks.set.mock.calls[1][1]).toEqual({ familyId: "new-kitchen" });
    expect(mocks.commit).toHaveBeenCalledTimes(1);
  });
  it("does not report success if the atomic create fails", async () => {
    mocks.commit.mockRejectedValue(new Error("offline"));
    await expect(createKitchen("Kitchen", user)).rejects.toThrow("offline");
    await expect(createKitchen(" ", user)).rejects.toThrow("kitchen name");
  });
  it("joins through a minimal invitation and a timestamped private-profile proof", async () => {
    mocks.getDoc
      .mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ familyId: "shared" }),
      })
      .mockRejectedValueOnce({ code: "permission-denied" });
    expect(await joinKitchen(code.toLowerCase(), user)).toBe("shared");
    expect(mocks.set).toHaveBeenCalledWith(
      { path: "users/member", id: "member" },
      expect.objectContaining({
        joinRequest: { familyId: "shared", code, requestedAt: "server-time" },
      }),
      { merge: true },
    );
    expect(mocks.commit).toHaveBeenCalledTimes(1);
  });
  it("preserves an existing owner's role when reopening an invite", async () => {
    mocks.getDoc
      .mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ familyId: "shared" }),
      })
      .mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ members: { member: { role: "owner" } } }),
      });
    await joinKitchen(code, user);
    expect(mocks.set).toHaveBeenCalledTimes(1);
    expect(mocks.set.mock.calls[0][0].path).toBe("users/member");
    expect(mocks.set.mock.calls[0][1]).not.toHaveProperty("joinRequest");
  });
  it("rejects legacy/unknown invites without writing membership", async () => {
    await expect(joinKitchen("OLD12345", user)).rejects.toThrow(
      "fresh 32-character",
    );
    mocks.getDoc.mockResolvedValueOnce({ exists: () => false });
    await expect(joinKitchen(code, user)).rejects.toThrow("Invalid invite");
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it("leaves membership untouched on transient private-read failures", async () => {
    mocks.getDoc
      .mockResolvedValueOnce({
        exists: () => true,
        data: () => ({ familyId: "shared" }),
      })
      .mockRejectedValueOnce({ code: "unavailable" });
    await expect(joinKitchen(code, user)).rejects.toEqual({
      code: "unavailable",
    });
    expect(mocks.commit).not.toHaveBeenCalled();
  });
  it("rotates a kitchen code and creates its index atomically", async () => {
    const next = await rotateKitchenInvite("shared");
    expect(next).toMatch(/^[A-F0-9]{32}$/);
    expect(mocks.update).toHaveBeenCalledWith(
      { path: "families/shared", id: "shared" },
      { inviteCode: next },
    );
    expect(mocks.set).toHaveBeenCalledWith(
      { path: `familyInvites/${next}`, id: next },
      { familyId: "shared" },
    );
    expect(mocks.commit).toHaveBeenCalledTimes(1);
  });
});

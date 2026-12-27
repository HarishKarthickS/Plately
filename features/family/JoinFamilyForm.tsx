import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinKitchen } from "./familyAccess";
import { useAuthStore } from "@/features/family/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Users } from "lucide-react";

export function JoinFamilyForm() {
  const router = useRouter();
  const { user, setActiveFamilyId, setProfile } = useAuthStore();
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !inviteCode.trim()) return;

    setLoading(true);
    setError("");

    try {
      const familyId = await joinKitchen(inviteCode, user);

      setActiveFamilyId(familyId);
      const currentProfile = useAuthStore.getState().profile;
      if (currentProfile) {
        setProfile({
          ...currentProfile,
          familyIds: [
            ...new Set([...(currentProfile.familyIds || []), familyId]),
          ],
        });
      }

      router.push("/today");
    } catch (err) {
      console.error("Error joining family:", err);
      setError(err instanceof Error ? err.message : "Failed to join family");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleJoin} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="kitchen-code" className="block text-sm font-semibold">
          Invite code
        </label>
        <Input
          id="kitchen-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={32}
          placeholder="Enter Invite Code"
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value)}
          disabled={loading}
          required
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        type="submit"
        variant="secondary"
        className="w-full"
        disabled={loading || !inviteCode.trim()}
      >
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Users className="mr-2 h-4 w-4" />
        )}
        Join Family
      </Button>
    </form>
  );
}

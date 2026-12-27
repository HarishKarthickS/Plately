import { useState } from "react";
import { useRouter } from "next/navigation";
import { createKitchen } from "./familyAccess";
import { useAuthStore } from "@/features/family/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus } from "lucide-react";

export function CreateFamilyForm() {
  const router = useRouter();
  const { user, setActiveFamilyId, setProfile } = useAuthStore();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;

    setLoading(true);
    setError("");

    try {
      const newFamilyId = await createKitchen(name, user);

      // 3. Update Local State
      setActiveFamilyId(newFamilyId);
      // Optimistically update profile familyIds to avoiding waiting for auth listener
      const currentProfile = useAuthStore.getState().profile;
      if (currentProfile) {
        setProfile({
          ...currentProfile,
          familyIds: [...(currentProfile.familyIds || []), newFamilyId],
        });
      }

      // 4. Redirect
      router.push("/today");
    } catch (err) {
      console.error("Error creating family:", err);
      setError(err instanceof Error ? err.message : "Failed to create family");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleCreate} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="kitchen-name" className="block text-sm font-semibold">
          Kitchen name
        </label>
        <Input
          id="kitchen-name"
          maxLength={80}
          placeholder="My Family Name (e.g. The Smiths)"
          value={name}
          onChange={(e) => setName(e.target.value)}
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
        className="w-full"
        disabled={loading || !name.trim()}
      >
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Plus className="mr-2 h-4 w-4" />
        )}
        Create Family
      </Button>
    </form>
  );
}

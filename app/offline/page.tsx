import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border bg-card p-8 text-center">
        <CloudOff
          aria-hidden="true"
          className="mx-auto mb-4 size-8 text-muted-foreground"
        />
        <h1 className="font-display text-4xl font-semibold">
          You&apos;re offline
        </h1>
        <p className="mx-auto mt-3 text-muted-foreground">
          This page needs an internet connection. Your daily menu may be
          available if you opened it on this device before.
        </p>
        <Button asChild className="mt-6">
          <Link href="/today">Open daily menu</Link>
        </Button>
      </div>
    </main>
  );
}

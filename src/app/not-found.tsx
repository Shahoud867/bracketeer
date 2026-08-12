import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Trophy } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <Trophy className="mb-4 size-10 text-muted" />
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">
        The tournament or page you&apos;re looking for doesn&apos;t exist or may have been
        removed.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}

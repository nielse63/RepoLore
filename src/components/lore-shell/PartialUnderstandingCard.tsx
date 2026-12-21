"use client";

import { useLoreShell } from "@/components/lore-shell/LoreShellContext";
import { Card } from "@/components/ui/Card";
import { TriangleAlert, X } from "lucide-react";
import { useState } from "react";

export function PartialUnderstandingCard({ gapsCount }: { gapsCount: number }) {
  const { openDialog } = useLoreShell();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <section id="partial-understanding-card">
      <Card className="bg-red-100">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm text-muted flex items-center">
            <TriangleAlert className="mr-2" />
            <strong>Understanding is partial</strong>
          </p>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss"
            className="-m-2.5 rounded p-2.5 text-muted hover:bg-border/20 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2">
          {gapsCount === 0
            ? "Some parts of the analysis could not be completed."
            : `Repo Lore found ${gapsCount} gap${
                gapsCount === 1 ? "" : "s"
              } while analyzing this repository, so some conclusions may be incomplete.`}
        </p>
        {gapsCount > 0 && (
          <button
            type="button"
            onClick={(event) => openDialog("analysis", event.currentTarget)}
            className="mt-2 text-sm font-medium text-primary hover:underline"
          >
            View gaps <span aria-hidden="true">→</span>
          </button>
        )}
      </Card>
    </section>
  );
}

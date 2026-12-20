import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { SourceLink } from "@/components/ui/SourceLink";
import { listItemKey } from "@/lib/list-item-key";
import type { Evidence, SourceLocation } from "@/lore/model";
import { ExternalLink } from "lucide-react";
import { useId } from "react";

/** The inspected location on GitHub, at the analyzed commit. */
export function ViewOnGitHubLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
    >
      View on GitHub
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** An inspector's evidence list: each entry's source, certainty and description. */
export function InspectorEvidence({
  evidence,
  sourceUrl,
}: {
  evidence: Evidence[];
  sourceUrl: (location: SourceLocation) => string;
}) {
  const headingId = useId();
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-foreground">
        <span id={headingId}>Evidence</span>{" "}
        <span className="font-normal text-muted">({evidence.length})</span>
      </h3>
      {evidence.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No evidence was recorded.</p>
      ) : (
        <ul aria-labelledby={headingId} className="mt-2 space-y-3 text-sm">
          {evidence.map((entry, i) => (
            <li key={listItemKey(i)}>
              <div className="flex flex-wrap items-center gap-2">
                {entry.location && (
                  <SourceLink location={entry.location} sourceUrl={sourceUrl} />
                )}
                <CertaintyBadge certainty={entry.certainty} />
              </div>
              <p className="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]">
                {entry.description}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

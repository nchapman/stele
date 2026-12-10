import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SystemApiPayload } from "../types.js";

interface GuidelinesViewProps {
  data: SystemApiPayload;
  platform: string;
}

export function GuidelinesView({ data, platform }: GuidelinesViewProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">UX Patterns</CardTitle>
          <CardDescription className="text-xs">
            Structured cross-platform interaction rules queried by agents via{" "}
            <code>stele_search_guidelines</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {data.patterns.map((pattern) => (
            <div key={pattern.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{pattern.title}</h2>
                <Badge variant="secondary">{pattern.category}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {pattern.summary}
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs">
                {pattern.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              {pattern.platformNotes[platform] && (
                <div className="mt-3 rounded-md bg-muted px-3 py-2 text-xs">
                  <strong className="uppercase">{platform} note:</strong>{" "}
                  {pattern.platformNotes[platform]}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Architecture Decision Records (ADRs)
          </CardTitle>
          <CardDescription className="text-xs">
            Captures the rationale behind design system tradeoffs so AI agents
            and engineers understand why constraints exist.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.decisions.map((adr) => (
            <div key={adr.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <code className="text-xs font-semibold text-muted-foreground">
                    {adr.id}
                  </code>
                  <h3 className="text-sm font-semibold">{adr.title}</h3>
                </div>
                <Badge variant="success" className="text-[10px]">
                  {adr.status} · {adr.date}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                <strong className="text-foreground">Context:</strong>{" "}
                {adr.context}
              </p>
              <p className="mt-1 text-xs">
                <strong>Decision:</strong> {adr.decision}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

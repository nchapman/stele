import type { SystemApiPayload } from "../types.js";

interface GuidelinesViewProps {
  data: SystemApiPayload;
  platform: string;
}

export function GuidelinesView({ data, platform }: GuidelinesViewProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <h1 className="text-xl font-semibold text-zinc-950">UX Patterns</h1>
        <p className="mt-1 text-xs text-zinc-500">
          Structured cross-platform interaction rules queried by agents via{" "}
          <code>stele_search_guidelines</code>.
        </p>

        <div className="mt-5 grid gap-4">
          {data.patterns.map((pattern) => (
            <div
              key={pattern.id}
              className="rounded-lg border border-zinc-200 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-950">
                  {pattern.title}
                </h2>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                  {pattern.category}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-600">{pattern.summary}</p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-zinc-700">
                {pattern.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              {pattern.platformNotes[platform] && (
                <div className="mt-3 rounded-md bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
                  <strong className="uppercase">{platform} note:</strong>{" "}
                  {pattern.platformNotes[platform]}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-zinc-950">
          Architecture Decision Records (ADRs)
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Captures the rationale behind design system tradeoffs so AI agents and
          engineers understand why constraints exist.
        </p>

        <div className="mt-4 space-y-4">
          {data.decisions.map((adr) => (
            <div key={adr.id} className="rounded-lg border border-zinc-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <code className="text-xs font-semibold text-zinc-500">
                    {adr.id}
                  </code>
                  <h3 className="text-sm font-semibold text-zinc-950">
                    {adr.title}
                  </h3>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  {adr.status} · {adr.date}
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-600">
                <strong>Context:</strong> {adr.context}
              </p>
              <p className="mt-1 text-xs text-zinc-800">
                <strong>Decision:</strong> {adr.decision}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

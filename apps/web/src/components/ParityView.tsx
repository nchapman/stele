import type { SystemApiPayload } from "../types.js";

interface ParityViewProps {
  data: SystemApiPayload;
}

const STATUS_BADGE: Record<string, string> = {
  stable: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  beta: "bg-blue-50 text-blue-700 ring-blue-200",
  planned: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  divergent: "bg-amber-50 text-amber-800 ring-amber-200",
  deprecated: "bg-red-50 text-red-700 ring-red-200",
  missing: "bg-red-50 text-red-700 ring-red-200",
};

export function ParityView({ data }: ParityViewProps) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6">
      <h1 className="text-xl font-semibold text-zinc-950">
        Cross-Platform Parity Matrix
      </h1>
      <p className="mt-1 text-xs text-zinc-500">
        Tracks real component coverage, native symbols, and version drift across
        all target platforms and Figma.
      </p>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500">
              <th className="py-2.5 pr-4 font-medium">Component</th>
              <th className="py-2.5 pr-4 font-medium">Canonical</th>
              {data.config.platforms.map((p) => (
                <th key={p.id} className="py-2.5 pr-4 font-medium">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {data.parity.map((row) => (
              <tr key={row.componentId} className="hover:bg-zinc-50/70">
                <td className="py-3 pr-4">
                  <div className="font-medium text-zinc-950">
                    {row.componentName}
                  </div>
                  <div className="text-[11px] text-zinc-500">{row.category}</div>
                </td>
                <td className="py-3 pr-4 font-mono text-zinc-700">
                  v{row.canonicalVersion}
                </td>
                {data.config.platforms.map((p) => {
                  const cell = row.platforms[p.id];
                  const status = cell?.status ?? "missing";
                  const style =
                    STATUS_BADGE[status] ?? "bg-zinc-100 text-zinc-600 ring-zinc-200";
                  return (
                    <td key={p.id} className="py-3 pr-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ${style}`}
                          >
                            {status}
                          </span>
                          {cell?.behindCanonical && (
                            <span className="text-[10px] font-medium text-amber-700">
                              v{cell.version} (behind)
                            </span>
                          )}
                        </div>
                        {cell?.symbol && (
                          <code className="text-[11px] text-zinc-600">
                            {cell.symbol}
                          </code>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

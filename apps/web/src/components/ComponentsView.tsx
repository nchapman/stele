import { useState } from "react";
import { CheckCircle2, XCircle, ExternalLink, AlertCircle } from "lucide-react";
import type { SystemApiPayload } from "../types.js";
import { ComponentPlayground } from "./previews/ComponentPlayground.js";

interface ComponentsViewProps {
  data: SystemApiPayload;
  platform: string;
  theme: string;
}

export function ComponentsView({ data, platform, theme }: ComponentsViewProps) {
  const [selectedId, setSelectedId] = useState(data.components[0]?.id ?? "");
  const component =
    data.components.find((c) => c.id === selectedId) ?? data.components[0];

  if (!component) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
        No components defined in this design system yet.
      </div>
    );
  }

  const activeBinding = component.platforms[platform];
  const webTokenPrefix = data.config.platforms.find(
    (p) => p.id === "web",
  )?.tokenPrefix;

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <div className="rounded-xl border border-zinc-200 bg-white p-3">
        <div className="px-2 pb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
          Components ({data.components.length})
        </div>
        <div className="space-y-1">
          {data.components.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                c.id === component.id
                  ? "bg-zinc-900 font-medium text-white"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <span>{c.name}</span>
              <span
                className={`text-[10px] ${
                  c.id === component.id ? "text-zinc-300" : "text-zinc-400"
                }`}
              >
                v{c.version}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold text-zinc-950">
                  {component.name}
                </h1>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                  {component.category}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  {component.status} · v{component.version}
                </span>
              </div>
              <p className="mt-2 text-sm text-zinc-600">{component.description}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-zinc-200 p-3">
              <div className="text-xs font-medium text-zinc-500">Variants</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {component.variants.map((v) => (
                  <code
                    key={v}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-800"
                  >
                    {v}
                  </code>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-200 p-3">
              <div className="text-xs font-medium text-zinc-500">States</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {component.states.map((s) => (
                  <code
                    key={s}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-800"
                  >
                    {s}
                  </code>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-zinc-200 p-3">
              <div className="text-xs font-medium text-zinc-500">Bound Tokens</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {component.tokens.slice(0, 6).map((t) => (
                  <code
                    key={t}
                    className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-800"
                  >
                    {t}
                  </code>
                ))}
                {component.tokens.length > 6 && (
                  <span className="text-[11px] text-zinc-500">
                    +{component.tokens.length - 6} more
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <ComponentPlayground
          component={component}
          tokens={data.tokens}
          theme={theme}
          webTokenPrefix={webTokenPrefix}
        />

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">
              Platform Binding — <span className="uppercase">{platform}</span>
            </h2>
            {activeBinding && (
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
                  {activeBinding.status} · v{activeBinding.version}
                </span>
                {activeBinding.url && /^https?:\/\//i.test(activeBinding.url) && (
                  <a
                    href={activeBinding.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-zinc-700 underline hover:text-zinc-950"
                  >
                    Open in Figma <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {activeBinding ? (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-4 text-xs text-zinc-600">
                <div>
                  Symbol: <code className="font-semibold text-zinc-900">{activeBinding.symbol}</code>
                </div>
                {activeBinding.importPath && (
                  <div>
                    Import: <code className="text-zinc-900">{activeBinding.importPath}</code>
                  </div>
                )}
                {activeBinding.componentKey && (
                  <div>
                    Key: <code className="text-zinc-900">{activeBinding.componentKey}</code>
                  </div>
                )}
              </div>
              {activeBinding.snippet && (
                <pre className="overflow-x-auto rounded-lg bg-zinc-950 p-4 text-xs text-zinc-100">
                  <code>{activeBinding.snippet}</code>
                </pre>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">
              No binding registered for platform "{platform}".
            </p>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-zinc-900">
              Anatomy & Accessibility
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-zinc-700">
              {component.anatomy.map((part) => (
                <li key={part.part}>
                  <code className="font-semibold text-zinc-950">{part.part}</code>
                  {part.optional && (
                    <span className="ml-1 text-zinc-400">(optional)</span>
                  )}{" "}
                  — {part.description}
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700">
              <div>
                <strong>Role:</strong> <code>{component.accessibility.role}</code>
              </div>
              <div className="mt-1">
                <strong>Screen reader:</strong>{" "}
                {component.accessibility.screenReader}
              </div>
              <div className="mt-1">
                <strong>Keyboard:</strong>{" "}
                {component.accessibility.keyboard.join(" · ")}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-zinc-900">
              Usage Rules & Platform Divergences
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              {component.guidelines.do.map((item) => (
                <div key={item} className="flex items-start gap-2 text-zinc-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </div>
              ))}
              {component.guidelines.dont.map((item) => (
                <div key={item} className="flex items-start gap-2 text-zinc-700">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {component.platformDivergences.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-zinc-100 pt-3">
                <div className="text-xs font-medium text-zinc-900">
                  Intentional Platform Divergences
                </div>
                {component.platformDivergences.map((div) => (
                  <div
                    key={`${div.platform}-${div.reason}`}
                    className="flex items-start gap-2 rounded-lg bg-amber-50/70 p-2.5 text-xs text-amber-950"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <div>
                      <strong className="uppercase">{div.platform}:</strong>{" "}
                      {div.reason}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

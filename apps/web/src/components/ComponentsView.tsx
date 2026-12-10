import { useState } from "react";
import { CheckCircle2, XCircle, ExternalLink, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          No components defined in this design system yet.
        </CardContent>
      </Card>
    );
  }

  const activeBinding = component.platforms[platform];
  const webTokenPrefix = data.config.platforms.find(
    (p) => p.id === "web",
  )?.tokenPrefix;

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <Card className="h-fit py-3">
        <CardContent className="px-3">
          <div className="px-2 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Components ({data.components.length})
          </div>
          <div className="space-y-1">
            {data.components.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                  c.id === component.id
                    ? "bg-primary font-medium text-primary-foreground"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span>{c.name}</span>
                <span
                  className={`text-[10px] ${
                    c.id === component.id
                      ? "text-primary-foreground/75"
                      : "text-muted-foreground"
                  }`}
                >
                  v{c.version}
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-2xl">{component.name}</CardTitle>
              <Badge variant="secondary">{component.category}</Badge>
              <Badge variant="success">
                {component.status} · v{component.version}
              </Badge>
            </div>
            <CardDescription>{component.description}</CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border p-3">
                <div className="text-xs font-medium text-muted-foreground">
                  Variants
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {component.variants.map((v) => (
                    <Badge
                      key={v}
                      variant="secondary"
                      className="font-mono text-[11px]"
                    >
                      {v}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs font-medium text-muted-foreground">
                  States
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {component.states.map((s) => (
                    <Badge
                      key={s}
                      variant="secondary"
                      className="font-mono text-[11px]"
                    >
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs font-medium text-muted-foreground">
                  Bound Tokens
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {component.tokens.slice(0, 6).map((t) => (
                    <Badge
                      key={t}
                      variant="outline"
                      className="font-mono text-[11px]"
                    >
                      {t}
                    </Badge>
                  ))}
                  {component.tokens.length > 6 && (
                    <span className="text-[11px] text-muted-foreground">
                      +{component.tokens.length - 6} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <ComponentPlayground
          component={component}
          tokens={data.tokens}
          theme={theme}
          webTokenPrefix={webTokenPrefix}
        />

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm">
              Platform Binding — <span className="uppercase">{platform}</span>
            </CardTitle>
            {activeBinding && (
              <div className="flex items-center gap-2 text-xs">
                <Badge variant="secondary">
                  {activeBinding.status} · v{activeBinding.version}
                </Badge>
                {activeBinding.url && /^https?:\/\//i.test(activeBinding.url) && (
                  <a
                    href={activeBinding.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline hover:text-primary"
                  >
                    Open in Figma <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent>
            {activeBinding ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <div>
                    Symbol:{" "}
                    <code className="font-semibold text-foreground">
                      {activeBinding.symbol}
                    </code>
                  </div>
                  {activeBinding.importPath && (
                    <div>
                      Import:{" "}
                      <code className="text-foreground">
                        {activeBinding.importPath}
                      </code>
                    </div>
                  )}
                  {activeBinding.componentKey && (
                    <div>
                      Key:{" "}
                      <code className="text-foreground">
                        {activeBinding.componentKey}
                      </code>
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
              <p className="text-xs text-muted-foreground">
                No binding registered for platform &quot;{platform}&quot;.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Anatomy & Accessibility</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-xs">
                {component.anatomy.map((part) => (
                  <li key={part.part}>
                    <code className="font-semibold">{part.part}</code>
                    {part.optional && (
                      <span className="ml-1 text-muted-foreground">
                        (optional)
                      </span>
                    )}{" "}
                    — <span className="text-muted-foreground">{part.description}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded-lg bg-muted p-3 text-xs">
                <div>
                  <strong>Role:</strong>{" "}
                  <code>{component.accessibility.role}</code>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Usage Rules & Platform Divergences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-xs">
                {component.guidelines.do.map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
                {component.guidelines.dont.map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              {component.platformDivergences.length > 0 && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <div className="text-xs font-medium">
                      Intentional Platform Divergences
                    </div>
                    {component.platformDivergences.map((div) => (
                      <div
                        key={`${div.platform}-${div.reason}`}
                        className="flex items-start gap-2 rounded-lg bg-amber-50/70 p-2.5 text-xs text-amber-950 dark:bg-amber-950/50 dark:text-amber-200"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div>
                          <strong className="uppercase">{div.platform}:</strong>{" "}
                          {div.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

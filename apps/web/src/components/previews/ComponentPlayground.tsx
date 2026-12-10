import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Loader2, Sparkles, ShieldCheck, X } from "lucide-react";
import type { ComponentSpec, ResolvedToken } from "../../types.js";
import { buildThemeCssVars } from "./tokenVars.js";

interface ComponentPlaygroundProps {
  component: ComponentSpec;
  tokens: ResolvedToken[];
  theme: string;
  webTokenPrefix?: string;
}

interface PreviewControls {
  variant: string;
  size: string;
  disabled: boolean;
  loading: boolean;
  error: boolean;
  checked: boolean;
  open: boolean;
  onCheckedChange: (next: boolean) => void;
  onOpenChange: (next: boolean) => void;
}

function ButtonPreview({
  variant,
  size,
  disabled,
  loading,
}: PreviewControls) {
  const heightMap: Record<string, string> = {
    sm: "var(--ds-button-height-sm, 36px)",
    md: "var(--ds-button-height-md, 40px)",
    lg: "var(--ds-button-height-lg, 44px)",
    icon: "var(--ds-button-height-md, 40px)",
  };

  const variantStyles: Record<string, CSSProperties> = {
    default: {
      backgroundColor: "var(--ds-color-primary)",
      color: "var(--ds-color-primary-foreground)",
      border: "1px solid transparent",
    },
    secondary: {
      backgroundColor: "var(--ds-color-secondary)",
      color: "var(--ds-color-secondary-foreground)",
      border: "1px solid transparent",
    },
    outline: {
      backgroundColor: "transparent",
      color: "var(--ds-color-foreground)",
      border: "1px solid var(--ds-color-border)",
    },
    ghost: {
      backgroundColor: "transparent",
      color: "var(--ds-color-foreground)",
      border: "1px solid transparent",
    },
    destructive: {
      backgroundColor: "var(--ds-color-destructive)",
      color: "var(--ds-color-destructive-foreground)",
      border: "1px solid transparent",
    },
  };

  const isIcon = size === "icon";
  const style: CSSProperties = {
    height: heightMap[size] ?? heightMap["md"],
    width: isIcon ? heightMap["icon"] : undefined,
    paddingLeft: isIcon ? 0 : "var(--ds-button-paddingX-md, 16px)",
    paddingRight: isIcon ? 0 : "var(--ds-button-paddingX-md, 16px)",
    borderRadius: "var(--ds-radius-control, 8px)",
    fontSize: "var(--ds-font-size-sm, 14px)",
    fontWeight: 500,
    opacity: disabled ? 0.5 : 1,
    cursor: disabled || loading ? "not-allowed" : "pointer",
    transition: "all var(--ds-motion-duration-fast, 120ms) ease",
    ...(variantStyles[variant] ?? variantStyles["default"]),
  };

  return (
    <button
      type="button"
      disabled={disabled || loading}
      style={style}
      className="inline-flex items-center justify-center gap-2 select-none focus:outline-2 focus:outline-offset-2"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isIcon ? (
        <Sparkles className="h-4 w-4" />
      ) : null}
      {!isIcon && (loading ? "Saving..." : "Save changes")}
    </button>
  );
}

function InputPreview({ variant, disabled, error }: PreviewControls) {
  const [value, setValue] = useState("alex@duckduckgo.com");
  const isError = error || variant === "error";

  return (
    <div className="w-full max-w-sm space-y-1.5 text-left">
      <label
        htmlFor="stele-preview-input"
        style={{
          color: "var(--ds-color-foreground)",
          fontSize: "var(--ds-font-size-sm, 14px)",
          fontWeight: 500,
        }}
        className="block"
      >
        Email address
      </label>
      <input
        id="stele-preview-input"
        type="email"
        value={value}
        disabled={disabled}
        aria-invalid={isError}
        onChange={(e) => setValue(e.target.value)}
        placeholder="you@example.com"
        style={{
          height: "var(--ds-input-height-md, 40px)",
          paddingLeft: "var(--ds-input-paddingX, 12px)",
          paddingRight: "var(--ds-input-paddingX, 12px)",
          borderRadius: "var(--ds-radius-control, 8px)",
          backgroundColor: "var(--ds-color-background)",
          color: "var(--ds-color-foreground)",
          border: `1px solid ${isError ? "var(--ds-color-destructive)" : "var(--ds-color-input)"}`,
          fontSize: "var(--ds-font-size-sm, 14px)",
          opacity: disabled ? 0.55 : 1,
        }}
        className="w-full outline-none"
      />
      <p
        style={{
          color: isError
            ? "var(--ds-color-destructive)"
            : "var(--ds-color-muted-foreground)",
          fontSize: "var(--ds-font-size-xs, 12px)",
        }}
      >
        {isError
          ? "Please enter a valid email address."
          : "Used only for release notifications."}
      </p>
    </div>
  );
}

function CardPreview({ variant }: PreviewControls) {
  const isMuted = variant === "muted";
  const isInteractive = variant === "interactive";

  return (
    <div
      style={{
        backgroundColor: isMuted ? "var(--ds-color-muted)" : "var(--ds-color-card)",
        color: "var(--ds-color-card-foreground)",
        border: "1px solid var(--ds-color-border)",
        borderRadius: "var(--ds-radius-card, 12px)",
        padding: "var(--ds-card-padding, 24px)",
        cursor: isInteractive ? "pointer" : "default",
      }}
      className="w-full max-w-md text-left transition-shadow hover:shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div
          style={{
            fontSize: "var(--ds-font-size-lg, 18px)",
            fontWeight: 600,
          }}
        >
          Tracker Protection
        </div>
        <span
          style={{
            backgroundColor: "var(--ds-color-success)",
            color: "var(--ds-color-success-foreground)",
            borderRadius: "var(--ds-radius-badge, 9999px)",
            fontSize: "var(--ds-font-size-xs, 12px)",
            fontWeight: 500,
          }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5"
        >
          <ShieldCheck className="h-3 w-3" /> Active
        </span>
      </div>
      <p
        style={{
          color: "var(--ds-color-muted-foreground)",
          fontSize: "var(--ds-font-size-sm, 14px)",
          marginTop: "var(--ds-space-inline, 8px)",
        }}
      >
        Blocking hidden third-party trackers across Web, iOS, and Android using
        consistent semantic tokens.
      </p>
    </div>
  );
}

function BadgePreview({ variant, size }: PreviewControls) {
  const variantStyles: Record<string, CSSProperties> = {
    default: {
      backgroundColor: "var(--ds-color-primary)",
      color: "var(--ds-color-primary-foreground)",
      border: "1px solid transparent",
    },
    secondary: {
      backgroundColor: "var(--ds-color-secondary)",
      color: "var(--ds-color-secondary-foreground)",
      border: "1px solid transparent",
    },
    outline: {
      backgroundColor: "transparent",
      color: "var(--ds-color-foreground)",
      border: "1px solid var(--ds-color-border)",
    },
    success: {
      backgroundColor: "var(--ds-color-success)",
      color: "var(--ds-color-success-foreground)",
      border: "1px solid transparent",
    },
    warning: {
      backgroundColor: "var(--ds-color-warning)",
      color: "var(--ds-color-warning-foreground)",
      border: "1px solid transparent",
    },
    destructive: {
      backgroundColor: "var(--ds-color-destructive)",
      color: "var(--ds-color-destructive-foreground)",
      border: "1px solid transparent",
    },
  };

  const labels: Record<string, string> = {
    default: "Canonical",
    secondary: "Beta",
    outline: "Draft",
    success: "Protected",
    warning: "Deprecated",
    destructive: "Blocked",
  };

  return (
    <span
      style={{
        borderRadius: "var(--ds-radius-badge, 9999px)",
        fontSize: size === "sm" ? "11px" : "var(--ds-font-size-xs, 12px)",
        padding: size === "sm" ? "2px 8px" : "4px 10px",
        fontWeight: 500,
        ...(variantStyles[variant] ?? variantStyles["secondary"]),
      }}
      className="inline-flex items-center gap-1.5"
    >
      {labels[variant] ?? variant}
    </span>
  );
}

function SwitchPreview({ checked, disabled, onCheckedChange }: PreviewControls) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        style={{
          width: "var(--ds-switch-width, 44px)",
          height: "var(--ds-switch-height, 24px)",
          borderRadius: "9999px",
          backgroundColor: checked
            ? "var(--ds-color-primary)"
            : "var(--ds-color-input)",
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? "not-allowed" : "pointer",
          transition: "background-color var(--ds-motion-duration-normal, 200ms) ease",
        }}
        className="relative inline-flex shrink-0 items-center p-0.5"
      >
        <span
          style={{
            backgroundColor: "var(--ds-color-background)",
            transform: checked
              ? "translateX(calc(var(--ds-switch-width, 44px) - var(--ds-switch-height, 24px)))"
              : "translateX(0px)",
            transition: "transform var(--ds-motion-duration-normal, 200ms) ease",
          }}
          className="block h-5 w-5 rounded-full shadow-xs"
        />
      </button>
      <span
        style={{
          color: "var(--ds-color-foreground)",
          fontSize: "var(--ds-font-size-sm, 14px)",
          fontWeight: 500,
        }}
      >
        Block third-party trackers ({checked ? "On" : "Off"})
      </span>
    </div>
  );
}

function DialogPreview({ variant, open, onOpenChange }: PreviewControls) {
  const isDestructive = variant === "destructive";

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        style={{
          height: "var(--ds-button-height-md, 40px)",
          paddingLeft: "var(--ds-button-paddingX-md, 16px)",
          paddingRight: "var(--ds-button-paddingX-md, 16px)",
          borderRadius: "var(--ds-radius-control, 8px)",
          backgroundColor: isDestructive
            ? "var(--ds-color-destructive)"
            : "var(--ds-color-primary)",
          color: isDestructive
            ? "var(--ds-color-destructive-foreground)"
            : "var(--ds-color-primary-foreground)",
          fontSize: "var(--ds-font-size-sm, 14px)",
          fontWeight: 500,
        }}
        className="cursor-pointer"
      >
        Open {variant} dialog
      </button>
    );
  }

  return (
    <div
      role={isDestructive ? "alertdialog" : "dialog"}
      aria-label="Preview dialog"
      style={{
        backgroundColor: "var(--ds-color-popover)",
        color: "var(--ds-color-popover-foreground)",
        border: "1px solid var(--ds-color-border)",
        borderRadius: "var(--ds-radius-card, 12px)",
        padding: "var(--ds-card-padding, 24px)",
      }}
      className="w-full max-w-md text-left shadow-lg"
    >
      <div className="flex items-start justify-between gap-2">
        <div
          style={{
            fontSize: "var(--ds-font-size-lg, 18px)",
            fontWeight: 600,
          }}
        >
          {isDestructive ? "Clear browsing data?" : "Sync across devices?"}
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Close dialog"
          style={{ color: "var(--ds-color-muted-foreground)" }}
          className="cursor-pointer rounded p-1"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <p
        style={{
          color: "var(--ds-color-muted-foreground)",
          fontSize: "var(--ds-font-size-sm, 14px)",
          marginTop: "var(--ds-space-inline, 8px)",
        }}
      >
        {isDestructive
          ? "This permanently clears open tabs and browsing history on this device."
          : "Encrypted bookmarks and settings will sync automatically."}
      </p>
      <div
        style={{ marginTop: "var(--ds-space-stack, 16px)" }}
        className="flex justify-end gap-2"
      >
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          style={{
            height: "var(--ds-button-height-sm, 36px)",
            padding: "0 14px",
            borderRadius: "var(--ds-radius-control, 8px)",
            backgroundColor: "var(--ds-color-secondary)",
            color: "var(--ds-color-secondary-foreground)",
            fontSize: "var(--ds-font-size-sm, 14px)",
            fontWeight: 500,
          }}
          className="cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          style={{
            height: "var(--ds-button-height-sm, 36px)",
            padding: "0 14px",
            borderRadius: "var(--ds-radius-control, 8px)",
            backgroundColor: isDestructive
              ? "var(--ds-color-destructive)"
              : "var(--ds-color-primary)",
            color: isDestructive
              ? "var(--ds-color-destructive-foreground)"
              : "var(--ds-color-primary-foreground)",
            fontSize: "var(--ds-font-size-sm, 14px)",
            fontWeight: 500,
          }}
          className="cursor-pointer"
        >
          {isDestructive ? "Clear data" : "Enable sync"}
        </button>
      </div>
    </div>
  );
}

function GenericTokenPreview({
  component,
  tokens,
  theme,
}: {
  component: ComponentSpec;
  tokens: ResolvedToken[];
  theme: string;
}) {
  const bound = component.tokens
    .map((path) => tokens.find((t) => t.path === path))
    .filter((t): t is ResolvedToken => Boolean(t));

  return (
    <div className="w-full max-w-lg space-y-3 text-left">
      <div
        style={{
          color: "var(--ds-color-muted-foreground)",
          fontSize: "var(--ds-font-size-xs, 12px)",
        }}
      >
        Custom component — live token preview for <strong>{component.name}</strong> ({theme})
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {bound.slice(0, 9).map((t) => {
          const val = t.resolvedByTheme[theme];
          const isColor =
            t.type === "color" && typeof val === "string" && val.startsWith("#");
          return (
            <div
              key={t.path}
              style={{
                backgroundColor: "var(--ds-color-card)",
                border: "1px solid var(--ds-color-border)",
                borderRadius: "var(--ds-radius-control, 8px)",
              }}
              className="flex items-center gap-2 p-2"
            >
              {isColor && (
                <span
                  className="h-4 w-4 shrink-0 rounded border border-zinc-400/40"
                  style={{ backgroundColor: String(val) }}
                />
              )}
              <div className="min-w-0">
                <div
                  style={{ color: "var(--ds-color-foreground)" }}
                  className="truncate font-mono text-[10px] font-medium"
                >
                  {t.path}
                </div>
                <div
                  style={{ color: "var(--ds-color-muted-foreground)" }}
                  className="truncate font-mono text-[10px]"
                >
                  {String(val ?? "—")}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AlertPreview({ variant }: PreviewControls) {
  const isDestructive = variant === "destructive";
  return (
    <div
      role="alert"
      style={{
        backgroundColor: "var(--ds-color-card)",
        color: isDestructive
          ? "var(--ds-color-destructive, var(--ds-color-card-foreground))"
          : "var(--ds-color-card-foreground)",
        border: `1px solid ${
          isDestructive
            ? "var(--ds-color-destructive, var(--ds-color-border))"
            : "var(--ds-color-border)"
        }`,
        borderRadius: "var(--ds-radius-card, 12px)",
        padding: "16px",
      }}
      className="w-full max-w-md text-left"
    >
      <div className="text-sm font-semibold">
        {isDestructive ? "Sync failed" : "Heads up"}
      </div>
      <p
        style={{
          color: "var(--ds-color-muted-foreground, var(--ds-color-card-foreground))",
        }}
        className="mt-1 text-xs"
      >
        {isDestructive
          ? "Check your network connection and retry syncing your tokens."
          : "All design tokens are validated against WCAG AA contrast ratios."}
      </p>
    </div>
  );
}

function AvatarPreview({ size }: PreviewControls) {
  const px = size === "sm" ? 32 : size === "lg" ? 56 : 42;
  return (
    <div className="flex items-center gap-4">
      <div
        role="img"
        aria-label="Ada Lovelace"
        style={{
          width: `${px}px`,
          height: `${px}px`,
          borderRadius: "var(--ds-radius-full, 9999px)",
          backgroundColor: "var(--ds-color-muted)",
          color: "var(--ds-color-muted-foreground)",
          border: "1px solid var(--ds-color-border)",
        }}
        className="flex items-center justify-center text-xs font-semibold"
      >
        AL
      </div>
      <div className="text-left">
        <div className="text-sm font-medium">Ada Lovelace</div>
        <div
          style={{ color: "var(--ds-color-muted-foreground)" }}
          className="text-xs"
        >
          Design Systems Lead
        </div>
      </div>
    </div>
  );
}

function TabsPreview() {
  const [active, setActive] = useState<"account" | "security" | "tokens">("account");
  const tabs: Array<{ id: "account" | "security" | "tokens"; label: string; copy: string }> = [
    { id: "account", label: "Account", copy: "Manage profile details and workspace preferences." },
    { id: "security", label: "Security", copy: "Configure two-factor authentication and active sessions." },
    { id: "tokens", label: "Tokens", copy: "Inspect semantic tokens synced across all platforms." },
  ];
  const current = tabs.find((t) => t.id === active)!;
  return (
    <div className="w-full max-w-md space-y-3 text-left">
      <div
        role="tablist"
        style={{
          backgroundColor: "var(--ds-color-muted)",
          borderRadius: "var(--ds-radius-control, 8px)",
          padding: "4px",
        }}
        className="inline-flex gap-1"
      >
        {tabs.map((tab) => {
          const isSelected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(tab.id)}
              style={{
                backgroundColor: isSelected
                  ? "var(--ds-color-background)"
                  : "transparent",
                color: isSelected
                  ? "var(--ds-color-foreground)"
                  : "var(--ds-color-muted-foreground)",
                borderRadius: "var(--ds-radius-control, 6px)",
              }}
              className="cursor-pointer px-3 py-1.5 text-xs font-medium transition-colors"
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        style={{
          border: "1px solid var(--ds-color-border)",
          borderRadius: "var(--ds-radius-card, 8px)",
          padding: "14px",
          color: "var(--ds-color-muted-foreground)",
        }}
        className="text-xs"
      >
        {current.copy}
      </div>
    </div>
  );
}

function ToastPreview({ variant, open, onOpenChange }: PreviewControls) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        style={{
          backgroundColor: "var(--ds-color-primary)",
          color: "var(--ds-color-primary-foreground)",
          borderRadius: "var(--ds-radius-control, 8px)",
          padding: "8px 14px",
        }}
        className="cursor-pointer text-xs font-medium"
      >
        Trigger Toast
      </button>
    );
  }
  const isDestructive = variant === "destructive";
  return (
    <div
      role="status"
      style={{
        backgroundColor: "var(--ds-color-popover, var(--ds-color-card))",
        color: "var(--ds-color-popover-foreground, var(--ds-color-card-foreground))",
        border: `1px solid ${
          isDestructive
            ? "var(--ds-color-destructive, var(--ds-color-border))"
            : "var(--ds-color-border)"
        }`,
        borderRadius: "var(--ds-radius-card, 12px)",
        padding: "12px 16px",
      }}
      className="flex w-full max-w-md items-center justify-between gap-4 shadow-md"
    >
      <div className="text-left">
        <div className="text-xs font-semibold">
          {isDestructive ? "Failed to save token" : "Changes saved"}
        </div>
        <div
          style={{ color: "var(--ds-color-muted-foreground)" }}
          className="text-[11px]"
        >
          {isDestructive
            ? "Contrast ratio fell below 4.5:1."
            : "All 6 platform artifacts updated."}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpenChange(false)}
        style={{
          backgroundColor: "var(--ds-color-secondary, var(--ds-color-muted))",
          color: "var(--ds-color-secondary-foreground, var(--ds-color-foreground))",
          borderRadius: "var(--ds-radius-control, 6px)",
          padding: "4px 10px",
        }}
        className="cursor-pointer text-xs font-medium"
      >
        Undo
      </button>
    </div>
  );
}

export function ComponentPlayground({
  component,
  tokens,
  theme,
  webTokenPrefix,
}: ComponentPlaygroundProps) {
  const [variant, setVariant] = useState(component.variants[0] ?? "default");
  const [size, setSize] = useState(component.sizes[0] ?? "md");
  const [disabled, setDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [checked, setChecked] = useState(true);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    setVariant(component.variants[0] ?? "default");
    setSize(
      component.sizes.includes("md")
        ? "md"
        : (component.sizes[0] ?? "md"),
    );
    setDisabled(false);
    setLoading(false);
    setError(false);
    setChecked(true);
    setOpen(true);
  }, [component]);

  const cssVars = useMemo(
    () => buildThemeCssVars(tokens, theme, webTokenPrefix),
    [tokens, theme, webTokenPrefix],
  );

  const controls: PreviewControls = {
    variant,
    size,
    disabled,
    loading,
    error,
    checked,
    open,
    onCheckedChange: setChecked,
    onOpenChange: setOpen,
  };

  const hasDisabled = component.states.includes("disabled");
  const hasLoading = component.states.includes("loading");
  const hasError = component.states.includes("error");

  return (
    <div className="rounded-xl border bg-card p-6 text-card-foreground shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Live Interactive Preview</h2>
          <p className="text-xs text-muted-foreground">
            Styled dynamically from resolved <strong>{theme}</strong> theme
            tokens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {component.variants.length > 1 && (
            <select
              aria-label="Variant"
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
              className="rounded-md border border-input bg-background px-2.5 py-1 text-xs"
            >
              {component.variants.map((v) => (
                <option key={v} value={v}>
                  variant: {v}
                </option>
              ))}
            </select>
          )}

          {component.sizes.length > 1 && (
            <select
              aria-label="Size"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="rounded-md border border-input bg-background px-2.5 py-1 text-xs"
            >
              {component.sizes.map((s) => (
                <option key={s} value={s}>
                  size: {s}
                </option>
              ))}
            </select>
          )}

          {hasDisabled && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1">
              <input
                type="checkbox"
                checked={disabled}
                onChange={(e) => setDisabled(e.target.checked)}
              />
              disabled
            </label>
          )}

          {hasLoading && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1">
              <input
                type="checkbox"
                checked={loading}
                onChange={(e) => setLoading(e.target.checked)}
              />
              loading
            </label>
          )}

          {hasError && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1">
              <input
                type="checkbox"
                checked={error}
                onChange={(e) => setError(e.target.checked)}
              />
              error
            </label>
          )}
        </div>
      </div>

      <div
        style={{
          ...(cssVars as CSSProperties),
          backgroundColor: "var(--ds-color-background)",
          color: "var(--ds-color-foreground)",
          border: "1px solid var(--ds-color-border)",
        }}
        className="mt-4 flex min-h-44 items-center justify-center rounded-xl p-8 transition-colors"
      >
        {component.id === "button" ? (
          <ButtonPreview {...controls} />
        ) : component.id === "input" ? (
          <InputPreview {...controls} />
        ) : component.id === "card" ? (
          <CardPreview {...controls} />
        ) : component.id === "badge" ? (
          <BadgePreview {...controls} />
        ) : component.id === "switch" ? (
          <SwitchPreview {...controls} />
        ) : component.id === "dialog" ? (
          <DialogPreview {...controls} />
        ) : component.id === "alert" ? (
          <AlertPreview {...controls} />
        ) : component.id === "avatar" ? (
          <AvatarPreview {...controls} />
        ) : component.id === "tabs" ? (
          <TabsPreview />
        ) : component.id === "toast" ? (
          <ToastPreview {...controls} />
        ) : (
          <GenericTokenPreview
            component={component}
            tokens={tokens}
            theme={theme}
          />
        )}
      </div>
    </div>
  );
}

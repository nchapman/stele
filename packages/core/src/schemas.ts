import { z } from "zod";

export const TokenTierSchema = z.enum(["primitive", "semantic", "component"]);
export type TokenTier = z.infer<typeof TokenTierSchema>;

export const SemverSchema = z
  .string()
  .regex(
    /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/,
    "Must be a valid semantic version (e.g. 1.0.0 or 1.0.0-beta.1)",
  );

export const TokenPathSchema = z
  .string()
  .min(1)
  .regex(
    /^[a-zA-Z0-9][a-zA-Z0-9_-]*(?:\.[a-zA-Z0-9][a-zA-Z0-9_-]*)*$/,
    "Token path must be dot-separated segments (e.g. color.primary or space.2x)",
  );

export const TokenTypeSchema = z.enum([
  "color",
  "dimension",
  "fontFamily",
  "fontWeight",
  "duration",
  "cubicBezier",
  "string",
  "number",
]);
export type TokenType = z.infer<typeof TokenTypeSchema>;

export const TokenPrimitiveValueSchema = z.union([z.string(), z.number()]);
export type TokenPrimitiveValue = z.infer<typeof TokenPrimitiveValueSchema>;

export const TokenValueSchema = z.union([
  TokenPrimitiveValueSchema,
  z
    .record(z.string().min(1), TokenPrimitiveValueSchema)
    .refine((obj) => Object.keys(obj).length > 0, {
      message: "Theme value map must define at least one theme",
    }),
]);
export type TokenValue = z.infer<typeof TokenValueSchema>;

export const TokenDeprecationSchema = z.object({
  since: z.string(),
  replacement: z.string().optional(),
  reason: z.string(),
});

export const TokenEntrySchema = z.object({
  type: TokenTypeSchema,
  value: TokenValueSchema,
  description: z.string().default(""),
  deprecated: TokenDeprecationSchema.optional(),
});
export type TokenEntry = z.infer<typeof TokenEntrySchema>;

export const TokenFileSchema = z.object({
  $schema: z.string().optional(),
  tier: TokenTierSchema,
  description: z.string().default(""),
  tokens: z.record(TokenPathSchema, TokenEntrySchema),
});
export type TokenFile = z.infer<typeof TokenFileSchema>;

export const ThemeNameSchema = z
  .string()
  .min(1)
  .regex(/^[a-zA-Z0-9_-]+$/, "Theme names must be alphanumeric with optional hyphens/underscores");

export const PlatformConfigSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9_-]+$/, "Platform id must be lowercase alphanumeric"),
  name: z.string().min(1),
  kind: z.enum(["code", "design"]),
  language: z.string().min(1),
  unit: z.string().default("px"),
  tokenPrefix: z
    .string()
    .regex(/^[a-zA-Z0-9_-]*$/, "Token prefix must contain only safe identifier characters")
    .default(""),
  packageName: z.string().default(""),
});
export type PlatformConfig = z.infer<typeof PlatformConfigSchema>;

export const ContrastPairSchema = z.object({
  name: z.string().min(1),
  foreground: z.string().min(1),
  background: z.string().min(1),
  minRatio: z.number().positive().default(4.5),
});
export type ContrastPair = z.infer<typeof ContrastPairSchema>;

export const GitHubConfigSchema = z.object({
  owner: z.string().min(1),
  repo: z.string().min(1),
  baseBranch: z.string().default("main"),
  rootPath: z.string().default(""),
  prLabels: z.array(z.string()).default(["design-system"]),
  gapLabels: z.array(z.string()).default(["design-system", "system-gap"]),
});
export type GitHubConfig = z.infer<typeof GitHubConfigSchema>;

export const SteleConfigSchema = z
  .object({
    $schema: z.string().optional(),
    id: z.string().min(1),
    name: z.string().min(1),
    version: SemverSchema,
    description: z.string().default(""),
    themes: z.array(ThemeNameSchema).min(1),
    defaultTheme: ThemeNameSchema,
    platforms: z.array(PlatformConfigSchema).min(1),
    contrastPairs: z.array(ContrastPairSchema).default([]),
    github: GitHubConfigSchema.optional(),
  })
  .superRefine((cfg, ctx) => {
    if (!cfg.themes.includes(cfg.defaultTheme)) {
      ctx.addIssue({
        code: "custom",
        path: ["defaultTheme"],
        message: "defaultTheme must be listed in themes",
      });
    }
    if (new Set(cfg.themes).size !== cfg.themes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["themes"],
        message: "Configured themes must be unique",
      });
    }
    const platformIds = cfg.platforms.map((p) => p.id);
    if (new Set(platformIds).size !== platformIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["platforms"],
        message: "Configured platform IDs must be unique",
      });
    }
  });
export type SteleConfig = z.infer<typeof SteleConfigSchema>;

export const PlatformParityStatusSchema = z.enum([
  "stable",
  "beta",
  "planned",
  "divergent",
  "deprecated",
  "missing",
]);
export type PlatformParityStatus = z.infer<typeof PlatformParityStatusSchema>;

export const HttpUrlSchema = z
  .string()
  .url()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must use http:// or https://" },
  );

export const ComponentPlatformBindingSchema = z.object({
  status: PlatformParityStatusSchema,
  version: SemverSchema.default("0.0.0"),
  symbol: z.string().min(1),
  importPath: z.string().optional(),
  snippet: z.string().optional(),
  componentKey: z.string().optional(),
  url: HttpUrlSchema.optional(),
});
export type ComponentPlatformBinding = z.infer<typeof ComponentPlatformBindingSchema>;

export const SafeIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, "ID must start with an alphanumeric character and contain only letters, digits, hyphens, or underscores");

export const ComponentSpecSchema = z.object({
  id: SafeIdSchema,
  name: z.string().min(1),
  category: z.string().min(1),
  status: z.enum(["experimental", "proposed", "canonical", "deprecated"]).default("canonical"),
  version: SemverSchema.default("1.0.0"),
  deprecated: TokenDeprecationSchema.optional(),
  description: z.string(),
  anatomy: z.array(
    z.object({
      part: z.string(),
      optional: z.boolean().optional(),
      description: z.string(),
    }),
  ),
  variants: z.array(z.string()).default([]),
  sizes: z.array(z.string()).default([]),
  states: z.array(z.string()).default([]),
  props: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        default: z.string().optional(),
        description: z.string(),
      }),
    )
    .default([]),
  tokens: z.array(z.string()).default([]),
  accessibility: z.object({
    role: z.string(),
    minTouchTarget: z.record(z.string(), z.string()).default({}),
    keyboard: z.array(z.string()).default([]),
    screenReader: z.string(),
  }),
  guidelines: z.object({
    do: z.array(z.string()).default([]),
    dont: z.array(z.string()).default([]),
  }),
  platformDivergences: z
    .array(
      z.object({
        platform: z.string(),
        reason: z.string(),
      }),
    )
    .default([]),
  platforms: z.record(z.string(), ComponentPlatformBindingSchema),
});
export type ComponentSpec = z.infer<typeof ComponentSpecSchema>;

export const PatternSpecSchema = z.object({
  id: SafeIdSchema,
  title: z.string().min(1),
  category: z.string().min(1),
  platforms: z.array(z.string()).default([]),
  components: z.array(z.string()).default([]),
  summary: z.string(),
  rules: z.array(z.string()).min(1),
  platformNotes: z.record(z.string(), z.string()).default({}),
});
export type PatternSpec = z.infer<typeof PatternSpecSchema>;

export const DecisionSpecSchema = z.object({
  id: SafeIdSchema,
  title: z.string().min(1),
  status: z.enum(["proposed", "accepted", "superseded", "deprecated"]),
  supersededBy: SafeIdSchema.optional(),
  date: z.string(),
  platforms: z.array(z.string()).default([]),
  context: z.string(),
  decision: z.string(),
  consequences: z.array(z.string()).default([]),
});
export type DecisionSpec = z.infer<typeof DecisionSpecSchema>;

export const TokenChangeOperationSchema = z.object({
  kind: z.literal("upsert_token"),
  tier: TokenTierSchema,
  tokenPath: TokenPathSchema,
  entry: TokenEntrySchema,
});

export const ComponentBindingChangeSchema = z.object({
  kind: z.literal("update_platform_binding"),
  componentId: SafeIdSchema,
  platform: z.string().min(1),
  binding: ComponentPlatformBindingSchema,
});

export const ComponentUpsertChangeSchema = z.object({
  kind: z.literal("upsert_component"),
  component: ComponentSpecSchema,
});

export const PatternUpsertChangeSchema = z.object({
  kind: z.literal("upsert_pattern"),
  pattern: PatternSpecSchema,
});

export const DecisionUpsertChangeSchema = z.object({
  kind: z.literal("upsert_decision"),
  decision: DecisionSpecSchema,
});

export const ProposalOperationSchema = z.discriminatedUnion("kind", [
  TokenChangeOperationSchema,
  ComponentBindingChangeSchema,
  ComponentUpsertChangeSchema,
  PatternUpsertChangeSchema,
  DecisionUpsertChangeSchema,
]);
export type ProposalOperation = z.infer<typeof ProposalOperationSchema>;

export const ProposalInputSchema = z.object({
  title: z.string().min(3),
  rationale: z.string().min(5),
  author: z.string().default("ai-agent"),
  source: z.enum(["figma-mcp", "coding-agent", "web-ui", "cli"]).default("coding-agent"),
  operations: z.array(ProposalOperationSchema).min(1),
});
export type ProposalInput = z.infer<typeof ProposalInputSchema>;

export const GapReportInputSchema = z.object({
  title: z.string().min(3),
  platform: z.string().min(1),
  componentId: z.string().optional(),
  context: z.string().min(5),
  workaround: z.string().optional(),
  reporter: z.string().default("ai-agent"),
});
export type GapReportInput = z.infer<typeof GapReportInputSchema>;

export const AuditInputSchema = z.object({
  platform: z.string().min(1),
  code: z.string(),
});
export type AuditInput = z.infer<typeof AuditInputSchema>;

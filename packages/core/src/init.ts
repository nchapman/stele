import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  SteleConfigSchema,
  type ComponentPlatformBinding,
  type PlatformConfig,
} from "./schemas.js";

export interface InitDesignSystemOptions {
  name?: string;
  id?: string;
  platforms?: string[];
  themes?: string[];
  template?: "minimal" | "starter";
  force?: boolean;
}

export interface InitDesignSystemResult {
  dir: string;
  configId: string;
  filesCreated: string[];
}

const KNOWN_PLATFORMS: Record<string, PlatformConfig> = {
  web: {
    id: "web",
    name: "Web (React + CSS)",
    kind: "code",
    language: "typescript",
    unit: "px",
    tokenPrefix: "--ds-",
    packageName: "@org/design-tokens",
  },
  ios: {
    id: "ios",
    name: "iOS (SwiftUI)",
    kind: "code",
    language: "swift",
    unit: "pt",
    tokenPrefix: "DS",
    packageName: "DesignSystemKit",
  },
  macos: {
    id: "macos",
    name: "macOS (SwiftUI)",
    kind: "code",
    language: "swift",
    unit: "pt",
    tokenPrefix: "DS",
    packageName: "DesignSystemMac",
  },
  android: {
    id: "android",
    name: "Android (Jetpack Compose)",
    kind: "code",
    language: "kotlin",
    unit: "dp",
    tokenPrefix: "Ds",
    packageName: "com.org.designsystem",
  },
  windows: {
    id: "windows",
    name: "Windows (WinUI 3)",
    kind: "code",
    language: "xml",
    unit: "epx",
    tokenPrefix: "Ds",
    packageName: "Org.DesignSystem",
  },
  figma: {
    id: "figma",
    name: "Figma",
    kind: "design",
    language: "json",
    unit: "px",
    tokenPrefix: "",
    packageName: "Figma Variables / Core UI Kit",
  },
};

function slugifyId(input: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "my-design-system";
}

function buildPlatformConfig(id: string): PlatformConfig {
  const normalized = id.trim().toLowerCase();
  if (KNOWN_PLATFORMS[normalized]) {
    return KNOWN_PLATFORMS[normalized]!;
  }
  return {
    id: normalized,
    name: normalized.toUpperCase(),
    kind: "code",
    language: "json",
    unit: "px",
    tokenPrefix: "ds",
    packageName: normalized,
  };
}

function buildButtonBinding(platformId: string): ComponentPlatformBinding {
  switch (platformId) {
    case "web":
      return {
        status: "stable",
        version: "1.0.0",
        symbol: "Button",
        importPath: "@/components/ui/button",
        snippet: `<Button variant="default">Continue</Button>`,
      };
    case "ios":
    case "macos":
      return {
        status: "stable",
        version: "1.0.0",
        symbol: "DSButton",
        importPath: platformId === "macos" ? "DesignSystemMac" : "DesignSystemKit",
        snippet: `DSButton("Continue", variant: .primary) { }`,
      };
    case "android":
      return {
        status: "stable",
        version: "1.0.0",
        symbol: "DsButton",
        importPath: "com.org.designsystem.components.DsButton",
        snippet: `DsButton(text = "Continue", onClick = { })`,
      };
    case "windows":
      return {
        status: "stable",
        version: "1.0.0",
        symbol: "DsPrimaryButtonStyle",
        importPath: "Org.DesignSystem",
        snippet: `<Button Content="Continue" Style="{StaticResource DsPrimaryButtonStyle}" />`,
      };
    case "figma":
      return {
        status: "stable",
        version: "1.0.0",
        symbol: "Components / Button",
        componentKey: "figma:cmp:button-v1",
      };
    default:
      return {
        status: "planned",
        version: "0.0.0",
        symbol: "Button",
      };
  }
}

function buildThemedValue(
  themes: string[],
  lightValue: string,
  darkValue: string,
): Record<string, string> {
  const record: Record<string, string> = {};
  for (const theme of themes) {
    record[theme] = theme.toLowerCase().includes("dark") ? darkValue : lightValue;
  }
  return record;
}

export async function initDesignSystem(
  targetDir: string,
  options: InitDesignSystemOptions = {},
): Promise<InitDesignSystemResult> {
  const resolvedDir = path.resolve(targetDir);
  const force = options.force ?? false;

  try {
    const existing = await readdir(resolvedDir);
    if (existing.length > 0 && !force) {
      throw new Error(
        `Directory "${resolvedDir}" is not empty. Pass --force to overwrite.`,
      );
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      throw err;
    }
  }

  const folderName = path.basename(resolvedDir);
  const name = options.name?.trim() || `${folderName} Design System`;
  const id = options.id?.trim() || slugifyId(options.name ?? folderName);
  const themes =
    options.themes && options.themes.length > 0
      ? options.themes
      : ["light", "dark"];
  const platformIds =
    options.platforms && options.platforms.length > 0
      ? options.platforms
      : ["web", "ios", "android", "figma"];
  const platforms = platformIds.map(buildPlatformConfig);

  const config = SteleConfigSchema.parse({
    $schema: "https://stele.dev/schemas/config.v1.json",
    id,
    name,
    version: "0.1.0",
    description: `${name} — managed as a deterministic, cross-platform Stele source of truth.`,
    themes,
    defaultTheme: themes[0]!,
    platforms,
    contrastPairs: [
      {
        name: "Page body text",
        foreground: "color.foreground",
        background: "color.background",
        minRatio: 4.5,
      },
      {
        name: "Primary action label",
        foreground: "color.primary.foreground",
        background: "color.primary",
        minRatio: 4.5,
      },
    ],
  });

  const primitivesFile = {
    tier: "primitive",
    description: "Foundational palette, spacing, and radius primitives.",
    tokens: {
      "palette.white": { type: "color", value: "#FFFFFF", description: "White" },
      "palette.zinc.50": { type: "color", value: "#FAFAFA", description: "Zinc 50" },
      "palette.zinc.200": { type: "color", value: "#E4E4E7", description: "Zinc 200" },
      "palette.zinc.800": { type: "color", value: "#27272A", description: "Zinc 800" },
      "palette.zinc.900": { type: "color", value: "#18181B", description: "Zinc 900" },
      "palette.zinc.950": { type: "color", value: "#09090B", description: "Zinc 950" },
      "scale.space.2": { type: "dimension", value: 8, description: "Tight spacing" },
      "scale.space.4": { type: "dimension", value: 16, description: "Default spacing" },
      "scale.radius.md": { type: "dimension", value: 8, description: "Default control radius" },
    },
  };

  const semanticFile = {
    tier: "semantic",
    description: "Theme-aware semantic tokens consumed by product screens.",
    tokens: {
      "color.background": {
        type: "color",
        value: buildThemedValue(themes, "{palette.white}", "{palette.zinc.950}"),
        description: "Primary canvas background",
      },
      "color.foreground": {
        type: "color",
        value: buildThemedValue(themes, "{palette.zinc.950}", "{palette.zinc.50}"),
        description: "Primary foreground text",
      },
      "color.primary": {
        type: "color",
        value: buildThemedValue(themes, "{palette.zinc.900}", "{palette.zinc.50}"),
        description: "Primary action fill",
      },
      "color.primary.foreground": {
        type: "color",
        value: buildThemedValue(themes, "{palette.zinc.50}", "{palette.zinc.900}"),
        description: "Text/icon on primary fill",
      },
      "color.border": {
        type: "color",
        value: buildThemedValue(themes, "{palette.zinc.200}", "{palette.zinc.800}"),
        description: "Default hairline border",
      },
      "space.inline": {
        type: "dimension",
        value: "{scale.space.2}",
        description: "Horizontal gap between adjacent controls",
      },
      "space.stack": {
        type: "dimension",
        value: "{scale.space.4}",
        description: "Vertical gap between stacked sections",
      },
      "radius.control": {
        type: "dimension",
        value: "{scale.radius.md}",
        description: "Default interactive control corner radius",
      },
    },
  };

  const componentTokensFile = {
    tier: "component",
    description: "Component-scoped sizing tokens.",
    tokens: {
      "button.height.md": {
        type: "dimension",
        value: 40,
        description: "Default button height",
      },
    },
  };

  const buttonPlatforms: Record<string, ComponentPlatformBinding> = {};
  for (const p of platforms) {
    buttonPlatforms[p.id] = buildButtonBinding(p.id);
  }

  const buttonComponent = {
    id: "button",
    name: "Button",
    category: "actions",
    status: "canonical",
    version: "1.0.0",
    description: "Triggers an immediate action or form submission.",
    anatomy: [
      { part: "container", description: "Interactive surface with focus ring" },
      { part: "label", description: "Concise verb-first label" },
    ],
    variants: ["default", "outline"],
    sizes: ["md"],
    states: ["default", "hover", "focused", "disabled"],
    props: [
      {
        name: "variant",
        type: "'default' | 'outline'",
        default: "'default'",
        description: "Visual emphasis tier",
      },
    ],
    tokens: [
      "color.primary",
      "color.primary.foreground",
      "color.border",
      "radius.control",
      "button.height.md",
    ],
    accessibility: {
      role: "button",
      minTouchTarget: { ios: "44x44pt", android: "48x48dp", web: "40px height" },
      keyboard: ["Enter activates", "Space activates"],
      screenReader: "Announce concise action label and disabled state.",
    },
    guidelines: {
      do: ["Use one primary button per visible view."],
      dont: ["Do not use hardcoded hex colors."],
    },
    platformDivergences: [],
    platforms: buttonPlatforms,
  };

  const files: Array<{ relPath: string; content: unknown }> = [
    { relPath: "stele.config.json", content: config },
    { relPath: "tokens/primitives.tokens.json", content: primitivesFile },
    { relPath: "tokens/semantic.tokens.json", content: semanticFile },
    { relPath: "tokens/component.tokens.json", content: componentTokensFile },
    { relPath: "components/button.component.json", content: buttonComponent },
  ];

  const filesCreated: string[] = [];
  for (const file of files) {
    const dest = path.join(resolvedDir, file.relPath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, JSON.stringify(file.content, null, 2) + "\n", "utf8");
    filesCreated.push(file.relPath);
  }

  return { dir: resolvedDir, configId: config.id, filesCreated };
}

import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadDesignSystem } from "@stele/core";
import { ComponentPlayground } from "./ComponentPlayground.js";

const STARTER_DIR = path.resolve(import.meta.dirname, "../../../../../systems/starter");

describe("ComponentPlayground", () => {
  it("renders all 6 starter components with scoped theme CSS variables", async () => {
    const system = await loadDesignSystem(STARTER_DIR);

    for (const component of system.components) {
      const lightHtml = renderToStaticMarkup(
        <ComponentPlayground
          component={component}
          tokens={system.tokens}
          theme="light"
        />,
      );
      const darkHtml = renderToStaticMarkup(
        <ComponentPlayground
          component={component}
          tokens={system.tokens}
          theme="dark"
        />,
      );

      expect(lightHtml).toContain("--ds-color-background:#FFFFFF");
      expect(darkHtml).toContain("--ds-color-background:#09090B");
      expect(lightHtml).toContain("Live Interactive Preview");
    }
  });

  it("renders a graceful generic token preview for custom non-starter components", async () => {
    const system = await loadDesignSystem(STARTER_DIR);
    const customComponent = {
      ...system.components[0]!,
      id: "custom-banner",
      name: "Privacy Banner",
      tokens: ["color.primary", "color.background"],
    };

    const html = renderToStaticMarkup(
      <ComponentPlayground
        component={customComponent}
        tokens={system.tokens}
        theme="light"
      />,
    );

    expect(html).toContain("Custom component");
    expect(html).toContain("Privacy Banner");
    expect(html).toContain("color.primary");
  });
});

import { z } from "zod";
import {
  ComponentSpecSchema,
  DecisionSpecSchema,
  PatternSpecSchema,
  SteleConfigSchema,
  TokenFileSchema,
} from "./schemas.js";

export interface GeneratedJsonSchema {
  fileName: string;
  schema: Record<string, unknown>;
}

/**
 * Generate JSON Schema (Draft 2020-12) documents from Stele's canonical Zod schemas
 * for IDE autocomplete (VS Code / Cursor) and external tooling.
 */
export function generateJsonSchemas(): GeneratedJsonSchema[] {
  const entries: Array<{ fileName: string; schema: z.ZodType }> = [
    { fileName: "config.v1.json", schema: SteleConfigSchema },
    { fileName: "tokens.v1.json", schema: TokenFileSchema },
    { fileName: "component.v1.json", schema: ComponentSpecSchema },
    { fileName: "pattern.v1.json", schema: PatternSpecSchema },
    { fileName: "decision.v1.json", schema: DecisionSpecSchema },
  ];

  return entries.map(({ fileName, schema }) => ({
    fileName,
    schema: z.toJSONSchema(schema, { unrepresentable: "any" }) as Record<
      string,
      unknown
    >,
  }));
}

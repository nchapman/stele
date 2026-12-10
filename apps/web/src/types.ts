import type {
  AuditResult,
  ComponentSpec,
  ContrastCheckResult,
  DecisionSpec,
  EmittedArtifact,
  ParityMatrixRow,
  PatternSpec,
  ProposalPreview,
  ResolvedToken,
  SteleConfig,
  ValidationReport,
} from "@stele/core";

export interface SystemApiPayload {
  config: SteleConfig;
  tokens: ResolvedToken[];
  components: ComponentSpec[];
  patterns: PatternSpec[];
  decisions: DecisionSpec[];
  contrastChecks: ContrastCheckResult[];
  parity: ParityMatrixRow[];
  validation: ValidationReport;
}

export type {
  AuditResult,
  ComponentSpec,
  ContrastCheckResult,
  DecisionSpec,
  EmittedArtifact,
  ParityMatrixRow,
  PatternSpec,
  ProposalPreview,
  ResolvedToken,
  SteleConfig,
  ValidationReport,
};

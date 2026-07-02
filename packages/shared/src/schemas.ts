import { Ajv, type ValidateFunction } from "ajv";

const osInstall = {
  type: "object",
  required: ["windows", "macos", "linux"],
  additionalProperties: false,
  properties: {
    windows: { type: "string", minLength: 1 },
    macos: { type: "string", minLength: 1 },
    linux: { type: "string", minLength: 1 },
  },
} as const;

export const courseManifestSchema = {
  type: "object",
  required: [
    "formatVersion",
    "id",
    "title",
    "language",
    "level",
    "projectGoal",
    "description",
    "generatedBy",
    "createdAt",
    "tools",
    "modules",
  ],
  additionalProperties: false,
  properties: {
    formatVersion: { type: "integer", const: 1 },
    id: { type: "string", pattern: "^[a-z0-9][a-z0-9-]*$" },
    title: { type: "string", minLength: 1 },
    language: { type: "string", minLength: 1 },
    level: { enum: ["new-to-programming", "knows-another-language", "dabbled"] },
    projectGoal: { type: "string", minLength: 1 },
    description: { type: "string", minLength: 1 },
    generatedBy: { type: "string", minLength: 1 },
    createdAt: { type: "string", minLength: 1 },
    tools: {
      type: "array",
      items: {
        type: "object",
        required: ["name", "checkCommand", "why", "install"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1 },
          checkCommand: { type: "string", minLength: 1 },
          minVersion: { type: "string" },
          why: { type: "string", minLength: 1 },
          install: osInstall,
        },
      },
    },
    modules: {
      type: "array",
      minItems: 1,
      items: { type: "string", pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]*$" },
    },
  },
} as const;

export const moduleManifestSchema = {
  type: "object",
  required: ["title", "summary", "steps"],
  additionalProperties: false,
  properties: {
    title: { type: "string", minLength: 1 },
    summary: { type: "string", minLength: 1 },
    steps: {
      type: "array",
      minItems: 1,
      items: { type: "string", pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]*$" },
    },
  },
} as const;

export const stepManifestSchema = {
  type: "object",
  required: ["title", "test", "filesToOpen", "hints"],
  additionalProperties: false,
  properties: {
    title: { type: "string", minLength: 1 },
    test: {
      type: "object",
      required: ["command"],
      additionalProperties: false,
      properties: {
        command: { type: "string", minLength: 1 },
        cwd: { type: "string", minLength: 1 },
        timeoutMs: { type: "integer", minimum: 1000, maximum: 600000 },
      },
    },
    filesToOpen: { type: "array", items: { type: "string", minLength: 1 } },
    hints: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: { type: "string", minLength: 1 },
    },
  },
} as const;

export const progressSchema = {
  type: "object",
  required: ["courseId", "startedAt", "setupCompleted", "currentStep", "completedSteps", "stepStats"],
  additionalProperties: false,
  properties: {
    courseId: { type: "string", minLength: 1 },
    startedAt: { type: "string", minLength: 1 },
    setupCompleted: { type: "boolean" },
    currentStep: { type: ["string", "null"] },
    completedSteps: { type: "array", items: { type: "string" } },
    stepStats: {
      type: "object",
      additionalProperties: {
        type: "object",
        required: ["attempts", "hintsRevealed"],
        additionalProperties: false,
        properties: {
          attempts: { type: "integer", minimum: 0 },
          hintsRevealed: { type: "integer", minimum: 0 },
          completedAt: { type: "string" },
        },
      },
    },
  },
} as const;

const ajv = new Ajv({ allErrors: true, allowUnionTypes: true });

export const validateCourseManifest: ValidateFunction = ajv.compile(courseManifestSchema);
export const validateModuleManifest: ValidateFunction = ajv.compile(moduleManifestSchema);
export const validateStepManifest: ValidateFunction = ajv.compile(stepManifestSchema);
export const validateProgress: ValidateFunction = ajv.compile(progressSchema);

/** Formats ajv errors into "path: message" lines. */
export function formatErrors(validate: ValidateFunction): string[] {
  return (validate.errors ?? []).map((e) => `${e.instancePath || "/"}: ${e.message ?? "invalid"}`);
}

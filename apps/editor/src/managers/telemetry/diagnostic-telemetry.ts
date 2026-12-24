import {
  ASEPRITE_CODEC_ERROR_NAME,
  FileWriteStage,
  GlobalErrorScriptKind,
  GlobalErrorStage,
  PwaDiagnosticStage,
  PwaFailure,
  PwaScriptProbeOutcome,
  type DiagnosticRecord,
} from "$/managers/ports/diagnostics";
import { PwaOfflineStatus } from "$/managers/ports/pwa";
import type { TelemetryProperties } from "$/managers/ports/telemetry";
import { AsepriteIssueCode } from "@xprite/editor-core/import-export/aseprite/model";

enum WorkerState {
  Parsed = "parsed",
  Installing = "installing",
  Installed = "installed",
  Activating = "activating",
  Activated = "activated",
  Redundant = "redundant",
}

enum PermissionState {
  Granted = "granted",
  Denied = "denied",
  Prompt = "prompt",
}

enum OpfsDiagnosticStage {
  Construction = "construction",
  PostMessage = "post-message",
  Error = "error",
  MessageError = "messageerror",
  ReadResponse = "read-response",
}

enum OpfsDiagnosticOperation {
  Read = "read",
  Write = "write",
  Remove = "remove",
}

enum VisibilityStateValue {
  Visible = "visible",
  Hidden = "hidden",
}

const WORKER_STATES = Object.values(WorkerState);
const PERMISSION_STATES = Object.values(PermissionState);
const PWA_TEXT_FIELDS: Readonly<Record<string, readonly string[]>> = {
  stage: Object.values(PwaDiagnosticStage),
  failure: Object.values(PwaFailure),
  offline_status: Object.values(PwaOfflineStatus),
  worker_state: WORKER_STATES,
  controller_state: WORKER_STATES,
  active_state: WORKER_STATES,
  installing_state: WORKER_STATES,
  waiting_state: WORKER_STATES,
  script_probe_outcome: Object.values(PwaScriptProbeOutcome),
};
const FILE_WRITE_TEXT_FIELDS: Readonly<Record<string, readonly string[]>> = {
  stage: Object.values(FileWriteStage),
  permission: PERMISSION_STATES,
};
const OPFS_TEXT_FIELDS: Readonly<Record<string, readonly string[]>> = {
  stage: Object.values(OpfsDiagnosticStage),
  operation: Object.values(OpfsDiagnosticOperation),
};
const GLOBAL_ERROR_TEXT_FIELDS: Readonly<Record<string, readonly string[]>> = {
  stage: Object.values(GlobalErrorStage),
  script_kind: Object.values(GlobalErrorScriptKind),
  visibility: Object.values(VisibilityStateValue),
};
const PWA_BOOLEAN_FIELDS = [
  "online",
  "visible",
  "secure_context",
  "register_native",
  "controlled",
  "chunk_in_worker_build",
  "verified_controller",
  "status_pending",
  "retry_exhausted",
  "usable_worker",
];
const FILE_WRITE_BOOLEAN_FIELDS = ["user_activation"];
const GLOBAL_ERROR_BOOLEAN_FIELDS = ["has_error"];
const PWA_NUMBER_FIELDS = ["timeout_ms", "elapsed_ms", "attempt", "status", "script_probe_status"];
const FILE_WRITE_NUMBER_FIELDS = ["elapsed_ms"];
const OPFS_NUMBER_FIELDS = ["line", "column"];
const GLOBAL_ERROR_NUMBER_FIELDS = ["line", "column"];
const MAX_DIAGNOSTIC_NUMBER = 24 * 60 * 60 * 1000;
const WORKER_VERSION_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
/** Same-site build paths only: a bare worker script such as /sw.js, or a hashed /assets file. */
const SCRIPT_PATH_PATTERN = /^\/[A-Za-z0-9._-]{1,64}$/;
const ASSET_PATH_PATTERN = /^\/assets\/[A-Za-z0-9._/-]{1,128}$/;

function projectDetails(
  value: unknown,
  prefix: string,
  textFields: Readonly<Record<string, readonly string[]>>,
  booleanFields: readonly string[],
  numberFields: readonly string[],
): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const details = value as Record<string, unknown>;
  if (typeof details.stage !== "string" || !textFields.stage.includes(details.stage)) return {};
  const properties: Record<string, string | number | boolean | null> = {};
  for (const [key, allowed] of Object.entries(textFields)) {
    const field = details[key];
    if (typeof field === "string" && allowed.includes(field))
      properties[`${prefix}_${key}`] = field;
    else if (field === null) properties[`${prefix}_${key}`] = null;
  }
  for (const key of booleanFields) {
    const field = details[key];
    if (typeof field === "boolean") properties[`${prefix}_${key}`] = field;
  }
  for (const key of numberFields) {
    const field = details[key];
    if (
      typeof field === "number" &&
      Number.isInteger(field) &&
      field >= 0 &&
      field <= MAX_DIAGNOSTIC_NUMBER
    )
      properties[`${prefix}_${key}`] = field;
  }
  return properties;
}

const MAX_CODEC_ISSUES = 256;

/** Only fixed enum values leave local codec diagnostics; no parser messages or file metadata. */
export function telemetryAsepriteIssueCode(
  record: DiagnosticRecord,
): AsepriteIssueCode | undefined {
  if (record.name !== ASEPRITE_CODEC_ERROR_NAME || !Array.isArray(record.details?.codecIssues))
    return;
  const issues = record.details.codecIssues.slice(0, MAX_CODEC_ISSUES);
  const allowed = Object.values(AsepriteIssueCode);
  const valid = issues.filter(
    (issue): issue is { code: AsepriteIssueCode; fatal?: boolean } =>
      !!issue && typeof issue === "object" && allowed.includes(issue.code),
  );
  return (valid.find((issue) => issue.fatal === true) ?? valid[0])?.code;
}

/** Only fixed diagnostic fields cross the telemetry boundary; artwork and arbitrary details stay local. */
export function telemetryDiagnosticDetails(record: DiagnosticRecord): TelemetryProperties {
  const opfsDetails = record.details?.opfs as Record<string, unknown> | undefined;
  const opfs = projectDetails(opfsDetails, "opfs", OPFS_TEXT_FIELDS, [], OPFS_NUMBER_FIELDS);
  if (opfs.opfs_stage && typeof opfsDetails?.workerAnswered === "boolean")
    opfs.opfs_worker_answered = opfsDetails.workerAnswered;
  const pwa = projectDetails(
    record.details?.pwa,
    "pwa",
    PWA_TEXT_FIELDS,
    PWA_BOOLEAN_FIELDS,
    PWA_NUMBER_FIELDS,
  );
  const version = (record.details?.pwa as Record<string, unknown> | undefined)?.worker_version;
  if (pwa.pwa_stage && typeof version === "string" && WORKER_VERSION_PATTERN.test(version))
    pwa.pwa_worker_version = version;
  const pwaDetails = record.details?.pwa as Record<string, unknown> | undefined;
  const scriptPath = pwaDetails?.script_path;
  if (pwa.pwa_stage && typeof scriptPath === "string" && SCRIPT_PATH_PATTERN.test(scriptPath))
    pwa.pwa_script_path = scriptPath;
  for (const key of ["chunk", "resource"] as const) {
    const path = pwaDetails?.[key];
    if (pwa.pwa_stage && typeof path === "string" && ASSET_PATH_PATTERN.test(path))
      pwa[`pwa_${key}`] = path;
  }
  const asepriteIssueCode = telemetryAsepriteIssueCode(record);
  return {
    ...(asepriteIssueCode ? { aseprite_issue_code: asepriteIssueCode } : {}),
    ...opfs,
    ...pwa,
    ...projectDetails(
      record.details?.fileWrite,
      "file_write",
      FILE_WRITE_TEXT_FIELDS,
      FILE_WRITE_BOOLEAN_FIELDS,
      FILE_WRITE_NUMBER_FIELDS,
    ),
    ...projectDetails(
      record.details?.globalError,
      "global_error",
      GLOBAL_ERROR_TEXT_FIELDS,
      GLOBAL_ERROR_BOOLEAN_FIELDS,
      GLOBAL_ERROR_NUMBER_FIELDS,
    ),
  };
}

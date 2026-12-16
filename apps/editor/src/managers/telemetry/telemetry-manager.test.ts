import assert from "node:assert/strict";

import { describe, expect, it } from "vitest";

import { BrowserDiagnostics } from "$/adapters/diagnostics/browser-diagnostics";
import {
  automaticViewTransition,
  userViewTransition,
  EditorView,
  EditorViewChangeTrigger,
  EditorViewChangeReason,
} from "$/managers/editor/editor-view-transition";
import {
  DiagnosticSource,
  GlobalErrorScriptKind,
  GlobalErrorStage,
  ImportRejectionReason,
  UNSUPPORTED_IMPORT_FILE_ERROR_NAME,
} from "$/managers/ports/diagnostics";
import {
  DocumentOpenMethod,
  TelemetryEvent,
  TelemetryOperationAction,
  TelemetryOperationOutcome,
  TelemetryOperationPhase,
  type TelemetryProperties,
} from "$/managers/ports/telemetry";
import { TelemetryManager } from "$/managers/telemetry/telemetry-manager";
import { OpfsByteStore } from "@xprite/bedrock/browser/opfs";
import { BrowserStorageError } from "@xprite/bedrock/browser/storage-error";
import { AsepriteCodecError, AsepriteIssueCode } from "@xprite/editor-core/import-export";

describe("view telemetry", () => {
  it("reports initial entry once and preserves user, automatic and navigation causes", () => {
    const events: { event: TelemetryEvent; properties: TelemetryProperties }[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: (event, properties) => events.push({ event, properties }),
      captureException: () => {},
    });
    const selection = userViewTransition(EditorViewChangeReason.TabSelected);
    telemetry.viewChanged(EditorView.Home, selection);
    telemetry.viewChanged(EditorView.Home, selection);
    assert.equal(events.length, 1);
    assert.deepEqual(events[0], {
      event: TelemetryEvent.ViewChanged,
      properties: {
        from_view: null,
        to_view: EditorView.Home,
        trigger: EditorViewChangeTrigger.Initial,
        reason: EditorViewChangeReason.InitialLoad,
      },
    });
    telemetry.viewChanged(EditorView.Editor, selection);
    const automatic = automaticViewTransition(EditorViewChangeReason.LastDocumentClosed);
    telemetry.viewChanged(EditorView.Editor, automatic);
    telemetry.viewChanged(EditorView.Home, automatic);
    telemetry.viewChanged(EditorView.Editor, {
      trigger: EditorViewChangeTrigger.Navigation,
      reason: EditorViewChangeReason.HistoryNavigation,
    });
    assert.deepEqual(
      events
        .slice(1)
        .map(({ properties }) => [
          properties.from_view,
          properties.to_view,
          properties.trigger,
          properties.reason,
        ]),
      [
        [
          EditorView.Home,
          EditorView.Editor,
          EditorViewChangeTrigger.User,
          EditorViewChangeReason.TabSelected,
        ],
        [
          EditorView.Editor,
          EditorView.Home,
          EditorViewChangeTrigger.Automatic,
          EditorViewChangeReason.LastDocumentClosed,
        ],
        [
          EditorView.Home,
          EditorView.Editor,
          EditorViewChangeTrigger.Navigation,
          EditorViewChangeReason.HistoryNavigation,
        ],
      ],
    );
  });

  it("does not send view events when telemetry is disabled", () => {
    const telemetry = new TelemetryManager({
      enabled: false,
      capture: () => assert.fail("Disabled telemetry must not report"),
      captureException: () => {},
    });
    telemetry.viewChanged(
      EditorView.Recovery,
      userViewTransition(EditorViewChangeReason.RecoveryOpened),
    );
    telemetry.viewChanged(EditorView.Guide, userViewTransition(EditorViewChangeReason.TabSelected));
  });
});

describe("exception telemetry", () => {
  it("forwards real OPFS worker failures through the diagnostic allowlist", async () => {
    const captured: TelemetryProperties[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: () => {},
      captureException: (_exception, properties) => captured.push(properties),
    });
    const store = new OpfsByteStore("private-workspace", () => {
      const worker = {
        onerror: null as ((event: ErrorEvent) => void) | null,
        postMessage() {
          queueMicrotask(() =>
            worker.onerror?.({
              message: "Cannot read /Users/private/artwork.aseprite",
              filename: "https://example.test/assets/opfs-worker.js?token=secret",
              lineno: 12,
              colno: 3,
            } as ErrorEvent),
          );
        },
        terminate() {},
      };
      return worker as unknown as Worker;
    });
    try {
      await assert.rejects(store.read("private-project-id"), (error: unknown) => {
        assert.ok(error instanceof BrowserStorageError);
        telemetry.observeDiagnostic({
          id: "opfs",
          timestamp: 1,
          source: DiagnosticSource.Session,
          name: error.name,
          message: error.message,
          context: "open-browser-project",
          details: error.diagnosticDetails,
        });
        return true;
      });
      assert.deepEqual(captured, [
        {
          opfs_stage: "error",
          opfs_operation: "read",
          opfs_worker_answered: false,
          opfs_line: 12,
          opfs_column: 3,
          error_source: DiagnosticSource.Session,
          operation: "open-browser-project",
        },
      ]);
    } finally {
      store.close();
    }
  });

  it("attaches a scrubbed component stack to React boundary failures only", () => {
    const captured: TelemetryProperties[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: () => {},
      captureException: (_exception, properties) => captured.push(properties),
    });
    const base = { id: "1", timestamp: 1, name: "Error", message: "Minified React error #185" };
    telemetry.observeDiagnostic({
      ...base,
      source: DiagnosticSource.ReactBoundary,
      componentStack: "\n    at Frame (https://xprite.cc/assets/a.js:1:2)",
    });
    telemetry.observeDiagnostic({
      ...base,
      id: "2",
      message: "other",
      source: DiagnosticSource.GlobalError,
      componentStack: "at Ignored",
    });
    assert.equal(captured[0].component_stack, "at Frame (https://xprite.cc/assets/a.js:1:2)");
    assert.equal("component_stack" in captured[1], false);
  });

  it("does not report declined file permissions or echoes of a worker that could not load", () => {
    const captured: { name: string; source: unknown }[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: () => {},
      captureException: (exception, properties) =>
        captured.push({ name: exception.name, source: properties.error_source }),
    });
    const record = (id: string, name: string, source: DiagnosticSource) =>
      telemetry.observeDiagnostic({ id, timestamp: 1, name, message: `${name} ${id}`, source });
    record("1", "FileWritePermissionError", DiagnosticSource.Session);
    record("2", "WorkerLoadError", DiagnosticSource.RecoveryWorker);
    record("3", "WorkerLoadError", DiagnosticSource.Session);
    record("4", "WorkerLoadError", DiagnosticSource.ImportWorker);
    // The service worker adapter's stale-build report is the one that is kept.
    record("5", "WorkerLoadError", DiagnosticSource.ServiceWorker);
    record("6", "Error", DiagnosticSource.RecoveryWorker);
    assert.deepEqual(captured, [
      { name: "WorkerLoadError", source: DiagnosticSource.ServiceWorker },
      { name: "Error", source: DiagnosticSource.RecoveryWorker },
    ]);
  });

  it("records unsupported import files as expected editor_operation outcomes instead of exceptions", () => {
    const events: { event: TelemetryEvent; properties: TelemetryProperties }[] = [];
    const exceptions: TelemetryProperties[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: (event, properties) => events.push({ event, properties }),
      captureException: (_exception, properties) => exceptions.push(properties),
    });
    telemetry.observeDiagnostic({
      id: "unsupported-1",
      timestamp: 1,
      source: DiagnosticSource.Session,
      name: UNSUPPORTED_IMPORT_FILE_ERROR_NAME,
      message: "Could not open secret.json",
      context: "import",
      details: {
        source: { name: "secret.json", mimeType: "application/json" },
        importRejection: { reason: ImportRejectionReason.UnsupportedFormat },
      },
    });
    telemetry.observeDiagnostic({
      id: "unsupported-2",
      timestamp: 2,
      source: DiagnosticSource.Session,
      name: UNSUPPORTED_IMPORT_FILE_ERROR_NAME,
      message: "Could not open empty.png",
      context: "import",
      details: {
        importRejection: { reason: ImportRejectionReason.EmptyFile },
      },
    });
    expect(exceptions).toHaveLength(0);
    expect(events).toEqual([
      {
        event: TelemetryEvent.EditorOperation,
        properties: {
          action: TelemetryOperationAction.OpenDocument,
          phase: TelemetryOperationPhase.Finished,
          outcome: TelemetryOperationOutcome.Failed,
          open_method: DocumentOpenMethod.Import,
          reason: ImportRejectionReason.UnsupportedFormat,
        },
      },
      {
        event: TelemetryEvent.EditorOperation,
        properties: {
          action: TelemetryOperationAction.OpenDocument,
          phase: TelemetryOperationPhase.Finished,
          outcome: TelemetryOperationOutcome.Failed,
          open_method: DocumentOpenMethod.Import,
          reason: ImportRejectionReason.EmptyFile,
        },
      },
    ]);
  });

  it("classifies invalid-header Aseprite imports as expected editor_operation outcomes while keeping real codec and recovery errors as exceptions", () => {
    const events: { event: TelemetryEvent; properties: TelemetryProperties }[] = [];
    const exceptions: { exception: unknown; properties: TelemetryProperties }[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: (event, properties) => events.push({ event, properties }),
      captureException: (exception, properties) => exceptions.push({ exception, properties }),
    });
    const diagnostics = new BrowserDiagnostics({ onRecord: telemetry.observeDiagnostic });

    // 1. User imports a fake .aseprite file rejected by invalid-header preflight.
    const invalidHeader = new AsepriteCodecError("Could not open this Aseprite file.", [
      {
        code: AsepriteIssueCode.InvalidHeader,
        message: "Unexpected Aseprite magic 0x7b7b",
        fatal: true,
      },
    ]);
    diagnostics.capture(invalidHeader, DiagnosticSource.Session, { context: "import" });

    // 2. User imports a short renamed .aseprite file tagged by BrowserSessionPorts.
    const shortFake = Object.assign(
      new AsepriteCodecError("Could not open this Aseprite file.", [
        {
          code: AsepriteIssueCode.Truncated,
          message: "Aseprite header is shorter than 128 bytes",
          fatal: true,
        },
      ]),
      {
        diagnosticDetails: {
          importRejection: { reason: ImportRejectionReason.InvalidAsepriteHeader },
        },
      },
    );
    diagnostics.capture(shortFake, DiagnosticSource.Session, { context: "import" });

    // 3. Real codec failure during import (e.g. invalid chunk or internal codec throw) stays an exception.
    const invalidChunk = new AsepriteCodecError("Could not open this Aseprite file.", [
      { code: AsepriteIssueCode.InvalidChunk, message: "Bad chunk", fatal: true },
    ]);
    diagnostics.capture(invalidChunk, DiagnosticSource.Session, { context: "import" });

    const internalCodecBug = new AsepriteCodecError("Cel references missing layer 9");
    diagnostics.capture(internalCodecBug, DiagnosticSource.Session, { context: "import" });

    // 4. InvalidHeader outside user import (e.g. recovery hydration) stays an exception.
    const recoveryHeaderFailure = new AsepriteCodecError("Corrupt stored snapshot", [
      {
        code: AsepriteIssueCode.InvalidHeader,
        message: "Unexpected Aseprite magic 0x0",
        fatal: true,
      },
    ]);
    diagnostics.capture(recoveryHeaderFailure, DiagnosticSource.Session, {
      context: "initialization",
    });

    expect(events).toEqual([
      {
        event: TelemetryEvent.EditorOperation,
        properties: {
          action: TelemetryOperationAction.OpenDocument,
          phase: TelemetryOperationPhase.Finished,
          outcome: TelemetryOperationOutcome.Failed,
          open_method: DocumentOpenMethod.Import,
          reason: ImportRejectionReason.InvalidAsepriteHeader,
        },
      },
      {
        event: TelemetryEvent.EditorOperation,
        properties: {
          action: TelemetryOperationAction.OpenDocument,
          phase: TelemetryOperationPhase.Finished,
          outcome: TelemetryOperationOutcome.Failed,
          open_method: DocumentOpenMethod.Import,
          reason: ImportRejectionReason.InvalidAsepriteHeader,
        },
      },
    ]);
    expect(exceptions).toHaveLength(3);
    expect(exceptions[0].properties.aseprite_issue_code).toBe(AsepriteIssueCode.InvalidChunk);
    expect(exceptions[0].exception).toEqual({
      name: "AsepriteCodecError",
      message: "Aseprite file rejected (invalid-chunk)",
    });
    expect(exceptions[1].properties.aseprite_issue_code).toBeUndefined();
    expect(exceptions[1].exception).toMatchObject({
      name: "AsepriteCodecError",
      message: "Cel references missing layer 9",
      stack: expect.stringContaining("AsepriteCodecError"),
    });
    expect(exceptions[2].properties.aseprite_issue_code).toBe(AsepriteIssueCode.InvalidHeader);
    expect(exceptions[2].properties.operation).toBe("initialization");
  });

  it("suppresses document-URL injected global errors while forwarding structured metadata for app script errors", () => {
    const captured: TelemetryProperties[] = [];
    const telemetry = new TelemetryManager({
      enabled: true,
      capture: () => {},
      captureException: (_exception, properties) => captured.push(properties),
    });
    telemetry.observeDiagnostic({
      id: "injected",
      timestamp: 1,
      source: DiagnosticSource.GlobalError,
      name: "RangeError",
      message: "Maximum call stack size exceeded.",
      details: {
        globalError: {
          stage: GlobalErrorStage.WindowError,
          script_kind: GlobalErrorScriptKind.DocumentUrl,
          has_error: true,
          line: 235,
          column: 427,
          visibility: "hidden",
        },
      },
    });
    telemetry.observeDiagnostic({
      id: "real-app",
      timestamp: 2,
      source: DiagnosticSource.GlobalError,
      name: "RangeError",
      message: "Maximum call stack size exceeded.",
      details: {
        globalError: {
          stage: GlobalErrorStage.WindowError,
          script_kind: GlobalErrorScriptKind.Asset,
          has_error: true,
          line: 12,
          column: 34,
          visibility: "visible",
        },
      },
    });
    expect(captured).toEqual([
      {
        error_source: DiagnosticSource.GlobalError,
        global_error_stage: GlobalErrorStage.WindowError,
        global_error_script_kind: GlobalErrorScriptKind.Asset,
        global_error_has_error: true,
        global_error_line: 12,
        global_error_column: 34,
        global_error_visibility: "visible",
      },
    ]);
  });
});

describe("codec reason transport privacy", () => {
  it("carries only a safe reason through actual diagnostics and exception capture", () => {
    const captured: { exception: unknown; properties: TelemetryProperties }[] = [];
    const manager = new TelemetryManager({
      enabled: true,
      capture: () => {},
      captureException: (exception, properties) => captured.push({ exception, properties }),
    });
    const diagnostics = new BrowserDiagnostics({ onRecord: manager.observeDiagnostic });
    const error = new AsepriteCodecError("private raw parser message\nprivate multiline payload", [
      {
        code: AsepriteIssueCode.ResourceLimit,
        message: "/Users/private/secret.aseprite" + "x".repeat(10000),
        fatal: true,
        details: { bytes: [1, 2, 3] },
      },
    ]);
    Object.assign(error, {
      diagnosticDetails: {
        aseprite: { fileName: "secret.aseprite", byteLength: 123 },
        causeMessage: "unbounded private parser bytes",
        pwa: { stage: "update", online: true },
      },
    });
    diagnostics.capture(error, DiagnosticSource.Session, { context: "import" });
    expect(captured).toHaveLength(1);
    expect(captured[0].properties.aseprite_issue_code).toBe("resource-limit");
    expect(captured[0].properties.pwa_online).toBe(true);
    expect(JSON.stringify(captured)).not.toMatch(/private|secret|byteLength|\[1,2,3\]|codecIssues/);
    diagnostics.capture(new Error("ordinary failure"), DiagnosticSource.Session);
    expect(captured).toHaveLength(2);
    expect(captured[1].properties.aseprite_issue_code).toBeUndefined();
    diagnostics.capture(
      Object.assign(new Error("raw private text\nprivate multiline payload"), {
        name: "AsepriteCodecError",
        issues: [{ code: "secret.aseprite", message: "private" }],
      }),
      DiagnosticSource.Session,
    );
    expect(captured).toHaveLength(3);
    expect(captured[2].properties.aseprite_issue_code).toBeUndefined();
    expect(captured[2].exception).toEqual({
      name: "AsepriteCodecError",
      message: "Aseprite file rejected (unknown)",
    });
    expect(JSON.stringify(captured[2])).not.toMatch(/private|secret/);

    // An AsepriteCodecError without structured issues preserves scrubbed reason and stack.
    const unstructured = new AsepriteCodecError(
      "Unexpected state while reading /Users/private/secret.aseprite",
    );
    diagnostics.capture(unstructured, DiagnosticSource.Session, { context: "import" });
    expect(captured).toHaveLength(4);
    expect(captured[3].properties.aseprite_issue_code).toBeUndefined();
    expect(captured[3].exception).toMatchObject({
      name: "AsepriteCodecError",
      message: "Unexpected state while reading [local path]",
      stack: expect.stringContaining("AsepriteCodecError"),
    });
    expect(JSON.stringify(captured[3])).not.toMatch(/private|secret/);
  });
});

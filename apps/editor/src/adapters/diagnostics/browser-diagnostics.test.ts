import { describe, expect, it } from "vitest";

import {
  BrowserDiagnostics,
  globalErrorDiagnosticDetails,
  isOpaqueScriptError,
} from "$/adapters/diagnostics/browser-diagnostics";
import {
  DiagnosticSource,
  GlobalErrorScriptKind,
  GlobalErrorStage,
  type DiagnosticRecord,
} from "$/managers/ports/diagnostics";
import { AsepriteCodecError, AsepriteIssueCode } from "@xprite/editor-core/import-export";

describe("isOpaqueScriptError", () => {
  it("ignores the masked cross-origin error", () => {
    expect(isOpaqueScriptError({ message: "Script error.", filename: "", lineno: 0 })).toBe(true);
    expect(isOpaqueScriptError({ message: "Script error", error: null })).toBe(true);
  });

  it("keeps errors that carry any location or error object", () => {
    expect(isOpaqueScriptError({ message: "Script error.", error: new Error("x") })).toBe(false);
    expect(
      isOpaqueScriptError({
        message: "Script error.",
        filename: "https://xprite.cc/a.js",
        lineno: 3,
      }),
    ).toBe(false);
    expect(isOpaqueScriptError({ message: "Uncaught TypeError: x is undefined" })).toBe(false);
  });
});

describe("globalErrorDiagnosticDetails", () => {
  it("classifies injected browser scripts whose filename and stack only reference the HTML route", () => {
    const error = new RangeError("Maximum call stack size exceeded.");
    error.stack =
      "Ck@https://xprite.cc/:235:427\nAk@https://xprite.cc/:235:70\n@https://xprite.cc/editor:205:51";
    expect(
      globalErrorDiagnosticDetails(
        { filename: "https://xprite.cc/editor", lineno: 235, colno: 427, error },
        { pageUrl: "https://xprite.cc/editor", visibilityState: "hidden" },
      ),
    ).toEqual({
      stage: GlobalErrorStage.WindowError,
      script_kind: GlobalErrorScriptKind.DocumentUrl,
      has_error: true,
      line: 235,
      column: 427,
      visibility: "hidden",
    });
  });

  it("keeps errors whose filename or stack references an editor asset script", () => {
    const assetError = new RangeError("Maximum call stack size exceeded.");
    assetError.stack =
      "Ck@https://xprite.cc/editor:235:427\nloop@https://xprite.cc/assets/editor-index-abc.js:12:34";
    expect(
      globalErrorDiagnosticDetails(
        { filename: "https://xprite.cc/editor", lineno: 235, colno: 427, error: assetError },
        { pageUrl: "https://xprite.cc/editor", visibilityState: "visible" },
      ),
    ).toEqual({
      stage: GlobalErrorStage.WindowError,
      script_kind: GlobalErrorScriptKind.Asset,
      has_error: true,
      line: 235,
      column: 427,
      visibility: "visible",
    });
  });

  it("distinguishes external scripts and unknown locations", () => {
    expect(
      globalErrorDiagnosticDetails(
        { filename: "https://extension.example/inject.js", lineno: 1, colno: 2, error: null },
        { pageUrl: "https://xprite.cc/editor" },
      ),
    ).toEqual({
      stage: GlobalErrorStage.WindowError,
      script_kind: GlobalErrorScriptKind.External,
      has_error: false,
      line: 1,
      column: 2,
    });
    const noSource = new Error("no source");
    noSource.stack = "";
    expect(
      globalErrorDiagnosticDetails({ error: noSource }, { pageUrl: "https://xprite.cc/editor" }),
    ).toEqual({
      stage: GlobalErrorStage.WindowError,
      script_kind: GlobalErrorScriptKind.Unknown,
      has_error: true,
    });
  });
});

describe("BrowserDiagnostics codecIssues capture", () => {
  it("records details.codecIssues only when issues is non-empty", () => {
    const records: DiagnosticRecord[] = [];
    const diagnostics = new BrowserDiagnostics({ onRecord: (record) => records.push(record) });

    diagnostics.capture(new AsepriteCodecError("Internal codec bug"), DiagnosticSource.Session);
    diagnostics.capture(
      new AsepriteCodecError("Rejected", [
        { code: AsepriteIssueCode.ResourceLimit, message: "Too large", fatal: true },
      ]),
      DiagnosticSource.Session,
    );

    expect(records).toHaveLength(2);
    expect(records[0].details?.codecIssues).toBeUndefined();
    expect(records[1].details?.codecIssues).toEqual([
      { code: AsepriteIssueCode.ResourceLimit, message: "Too large", fatal: true },
    ]);
  });
});

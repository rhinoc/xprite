import assert from "node:assert/strict";

import { describe, it } from "vitest";

import {
  ASEPRITE_CODEC_ERROR_NAME,
  DiagnosticSource,
  type DiagnosticRecord,
} from "$/managers/ports/diagnostics";
import {
  telemetryComponentStack,
  telemetryException,
} from "$/managers/telemetry/exception-privacy";
import { AsepriteIssueCode } from "@xprite/editor-core/import-export";

function record(overrides: Partial<DiagnosticRecord>): DiagnosticRecord {
  return {
    id: "1",
    timestamp: 1,
    source: DiagnosticSource.Session,
    name: "Error",
    message: "Could not open [name].",
    ...overrides,
  };
}

describe("telemetryException", () => {
  it("appends a scrubbed cause message", () => {
    const result = telemetryException(
      record({
        message: "Could not open secret.png.",
        details: {
          causeMessage: "Failed to read /Users/me/art/secret.png (hero) at blob:https://x/1",
        },
      }),
      ["hero"],
    );
    assert.equal(
      result.message,
      "Could not open [file]. (cause: Failed to read [local path] ([document]) at [local resource])",
    );
    assert.ok(!result.message.includes("hero"), "document names are scrubbed");
  });

  it("leaves the message alone without a cause", () => {
    assert.equal(telemetryException(record({}), []).message, "Could not open [name].");
  });

  it("redacts structured AsepriteCodecError issues and drops parser stacks", () => {
    const valid = telemetryException(
      record({
        name: ASEPRITE_CODEC_ERROR_NAME,
        message: "raw /Users/me/secret.aseprite",
        stack: "AsepriteCodecError: raw\n    at decode (https://xprite.cc/assets/a.js:1:1)",
        details: {
          codecIssues: [{ code: AsepriteIssueCode.ResourceLimit, message: "secret", fatal: true }],
        },
      }),
      [],
    );
    assert.deepEqual(valid, {
      name: ASEPRITE_CODEC_ERROR_NAME,
      message: "Aseprite file rejected (resource-limit)",
    });

    const invalidCode = telemetryException(
      record({
        name: ASEPRITE_CODEC_ERROR_NAME,
        message: "raw /Users/me/secret.aseprite",
        stack: "AsepriteCodecError: raw\n    at decode (https://xprite.cc/assets/a.js:1:1)",
        details: {
          codecIssues: [{ code: "secret.aseprite", message: "private" }],
        },
      }),
      [],
    );
    assert.deepEqual(invalidCode, {
      name: ASEPRITE_CODEC_ERROR_NAME,
      message: "Aseprite file rejected (unknown)",
    });
  });

  it("preserves scrubbed message and stack when AsepriteCodecError has no codecIssues", () => {
    for (const details of [undefined, { codecIssues: [] }]) {
      const result = telemetryException(
        record({
          name: ASEPRITE_CODEC_ERROR_NAME,
          message: "Unexpected failure on /Users/me/secret.aseprite",
          stack:
            "AsepriteCodecError: Unexpected failure on /Users/me/secret.aseprite\n    at parse (https://xprite.cc/assets/a.js:2:3)",
          details,
        }),
        [],
      );
      assert.equal(result.name, ASEPRITE_CODEC_ERROR_NAME);
      assert.equal(result.message, "Unexpected failure on [local path]");
      assert.ok(result.stack?.includes("at parse (https://xprite.cc/assets/a.js:2:3)"));
      assert.ok(!result.stack?.includes("/Users/me"));
    }
  });
});

describe("telemetryComponentStack", () => {
  it("keeps component names and scrubs private text", () => {
    const stack =
      "\n    at Panel (https://xprite.cc/assets/x.js:2:3)\n    at hero (/Users/me/a.js)";
    const result = telemetryComponentStack(stack, ["hero"]);
    assert.ok(result.startsWith("at Panel (https://xprite.cc/assets/x.js:2:3)"));
    assert.ok(!result.includes("hero") && !result.includes("/Users/me"));
  });

  it("is bounded", () => {
    assert.equal(telemetryComponentStack("at A\n".repeat(5_000), []).length, 4_000);
  });
});

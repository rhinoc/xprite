import assert from "node:assert/strict";

import { build } from "esbuild";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, it, vi } from "vitest";

import { createBrowserProjectStorage } from "$/adapters/storage/project-storage";
import { IndexedDbProjectStorage } from "$/adapters/storage/project-storage/indexeddb";
import { OpfsPayloadStore, supportsOpfs } from "$/adapters/storage/project-storage/opfs";
import { ProjectStorageError } from "$/managers/ports/project-storage";
import { ProjectRepository } from "$/managers/storage/project-repository";
import { randomId, sha256Hex } from "@xprite/bedrock/browser/runtime-crypto";

describe("project-storage", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps the published head intact after an uncertain write and retries with a fresh generation", async () => {
    const catalog = new IndexedDbProjectStorage({
      factory: new IDBFactory(),
      databaseName: "uncertain-opfs",
    });
    const values = new Map<string, Uint8Array>();
    const writes: string[] = [];
    let failNext = false,
      nextId = 0;
    const opfs = {
      kind: "opfs" as const,
      async write(id: string, bytes: Uint8Array) {
        writes.push(id);
        values.set(id, bytes.slice());
        if (failNext) {
          failNext = false;
          throw new ProjectStorageError("io", "OPFS worker failed");
        }
      },
      async read(id: string) {
        return values.get(id)!;
      },
      async remove(id: string) {
        values.delete(id);
      },
    };
    const repo = new ProjectRepository({
      makeId: () => `generation-${++nextId}`,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
    });
    const input = {
      projectId: "project",
      expectedHead: null,
      metadata: { name: "Saved project" },
      bytes: new Uint8Array([1]),
    };
    const original = await repo.save(input);
    failNext = true;
    const updated = { ...input, expectedHead: original.head.id, bytes: new Uint8Array([2]) };
    await assert.rejects(repo.save(updated), (error) => error.code === "io");
    assert.equal((await catalog.get("project"))!.head.id, original.head.id);
    assert.deepEqual([...(await repo.load("project"))!.bytes], [1]);
    assert.equal(writes.length, 2, "the failed write is not replayed");
    const retried = await repo.save(updated);
    assert.equal(new Set(writes).size, 3, "explicit retry uses a new immutable key");
    assert.equal(retried.previous?.id, original.head.id);
    assert.deepEqual([...(await repo.load("project"))!.bytes], [2]);
    repo.close();
  });

  it("preserves original worker context through the project storage adapter", async () => {
    const original = new Error("worker script evaluation failed");
    const worker = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate() {},
      postMessage() {
        queueMicrotask(() =>
          worker.onerror?.(
            Object.assign(new Event("error"), { error: original, message: original.message }),
          ),
        );
      },
    };
    const store = new OpfsPayloadStore("test", () => worker as unknown as Worker);
    await assert.rejects(store.write("key", new Uint8Array([1])), (error: ProjectStorageError) => {
      assert.equal(error.name, "ProjectStorageError");
      assert.equal(error.code, "io");
      assert.equal((error.cause as Error & { cause?: unknown }).cause, original);
      assert.deepEqual(error.diagnosticDetails?.opfs, {
        stage: "error",
        workerAnswered: false,
        message: original.message,
        filename: undefined,
        line: undefined,
        column: undefined,
        operation: "write",
        requestId: 1,
      });
      return true;
    });
    store.close();
  });

  it("project-storage behavior", async () => {
    const factory = new IDBFactory();
    const a = new ProjectRepository(
      createBrowserProjectStorage({
        factory,
        databaseName: "draft-test",
        preferOpfs: false,
      }),
    );
    const b = new ProjectRepository(
      createBrowserProjectStorage({
        factory,
        databaseName: "draft-test",
        preferOpfs: false,
      }),
    );
    const input = {
      projectId: "project-a",
      expectedHead: null,
      metadata: { name: "Project A", revision: 1 },
      bytes: new Uint8Array([9, 1, 2, 3, 9]).subarray(1, 4),
    };
    const first = await a.save(input);
    assert.deepEqual([...(await b.load("project-a")).bytes], [1, 2, 3]);
    assert.equal(first.head.backend, "indexeddb");
    assert.equal((await b.list()).length, 1);
    await assert.rejects(b.save(input), (error) => error.code === "conflict");
    const race = await Promise.allSettled([
      a.save({ ...input, expectedHead: first.head.id, bytes: new Uint8Array([4]) }),
      b.save({ ...input, expectedHead: first.head.id, bytes: new Uint8Array([5]) }),
    ]);
    assert.equal(
      race.filter((result) => result.status === "fulfilled").length,
      1,
      "CAS permits exactly one concurrent publisher",
    );
    assert.equal(race.find((result) => result.status === "rejected").reason.code, "conflict");
    assert.equal((await a.load("project-a")).record.previous.id, first.head.id);
    assert.equal(await a.load("absent"), null);
    assert.equal(supportsOpfs(), false);

    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "failure-test" });
    const values = new Map();
    const removed = [];
    let failure;
    const opfs = {
      kind: "opfs",
      async remove(id) {
        removed.push(id);
        values.delete(id);
      },
      async write(id, bytes) {
        if (failure === "quota") throw new DOMException("Full", "QuotaExceededError");
        values.set(id, new Uint8Array(failure === "partial" ? bytes.subarray(0, 1) : bytes));
      },
      async read(id) {
        if (failure === "permission") throw new DOMException("Denied", "NotAllowedError");
        const bytes = values.get(id);
        if (!bytes) throw new ProjectStorageError("corrupt", "Missing");
        return bytes;
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
    });
    const good = await repo.save(input);
    for (const kind of ["quota", "partial"]) {
      failure = kind;
      await assert.rejects(
        repo.save({ ...input, expectedHead: good.head.id, bytes: new Uint8Array([3, 2, 1]) }),
      );
      assert.equal(
        (await catalog.get("project-a")).head.id,
        good.head.id,
        "failed writes preserve head",
      );
    }
    failure = undefined;
    const second = await repo.save({
      ...input,
      expectedHead: good.head.id,
      bytes: new Uint8Array([6, 7]),
    });
    values.get(second.head.id)[0] = 99;
    const recovered = await repo.load("project-a");
    assert.equal(recovered.recovered, true);
    assert.deepEqual([...recovered.bytes], [1, 2, 3]);
    assert.equal(recovered.record.head.id, second.head.id, "recovery retains CAS token");
    const third = await repo.save({
      ...input,
      expectedHead: second.head.id,
      bytes: new Uint8Array([8, 9]),
    });
    assert.equal(
      third.previous.id,
      good.head.id,
      "save after recovery keeps verified previous snapshot",
    );
    assert.ok(
      removed.includes(second.head.id),
      "replaced damaged head is collected after recovery save",
    );
    assert.ok(values.has(good.head.id), "verified previous is retained");
    values.delete(third.head.id);
    assert.equal(
      (await repo.load("project-a")).recovered,
      true,
      "missing head can recover previous",
    );
    failure = "permission";
    await assert.rejects(
      repo.load("project-a"),
      (error) => error.name === "NotAllowedError",
      "permission failures do not become stale recovery",
    );
    failure = undefined;
    const noOpfs = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { indexeddb: catalog },
      preferredBackend: "indexeddb",
    });
    await assert.rejects(noOpfs.load("project-a"), (error) => error.code === "unavailable");
    await assert.rejects(
      noOpfs.save({ ...input, expectedHead: third.head.id }),
      (error) => error.code === "unavailable",
      "existing OPFS projects never silently switch to IndexedDB",
    );
    values.delete(good.head.id);
    await assert.rejects(repo.load("project-a"), (error) => error.code === "corrupt");

    // Steady-state retention has exactly two generations, and a conflict collects
    // only the losing writer's newly created generation.
    const retainedCatalog = new IndexedDbProjectStorage({ factory, databaseName: "retention" });
    const retainedRepo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog: retainedCatalog,
      stores: { opfs },
      preferredBackend: "opfs",
    });
    values.clear();
    const r1 = await retainedRepo.save(input);
    const r2 = await retainedRepo.save({
      ...input,
      expectedHead: r1.head.id,
      bytes: new Uint8Array([4, 5, 6]),
    });
    const r3 = await retainedRepo.save({
      ...input,
      expectedHead: r2.head.id,
      bytes: new Uint8Array([7, 8, 9]),
    });
    assert.deepEqual([...values.keys()].sort(), [r2.head.id, r3.head.id].sort());
    const retainedRace = await Promise.allSettled([
      retainedRepo.save({ ...input, expectedHead: r3.head.id }),
      retainedRepo.save({ ...input, expectedHead: r3.head.id }),
    ]);
    assert.equal(retainedRace.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(values.size, 2);
    assert.ok(values.has(r3.head.id));
    retainedRepo.close();

    const isolated = new ProjectRepository(
      createBrowserProjectStorage({
        factory,
        databaseName: "isolated",
        preferOpfs: false,
      }),
    );
    assert.deepEqual(await isolated.list(), []);
    const retained = await catalog.read("missing").catch((error) => error);
    assert.equal(retained.code, "corrupt");
    await catalog.write("immutable", new Uint8Array([42]));
    await assert.rejects(catalog.write("immutable", new Uint8Array([0])));
    assert.deepEqual([...(await catalog.read("immutable"))], [42]);

    // Worker client copies buffers and preserves explicit worker/storage failures.
    const messages = [];
    const worker = {
      postMessage(message) {
        messages.push(message);
        queueMicrotask(() =>
          this.onmessage({
            data: {
              id: message.id,
              ok: true,
              bytes: message.operation === "read" ? new Uint8Array([7]).buffer : undefined,
            },
          }),
        );
      },
      terminate() {},
    };
    const workerStore = new OpfsPayloadStore("test-namespace", () => worker);
    const original = new Uint8Array([1, 2]);
    await workerStore.write("valid-key", original);
    assert.notEqual(messages[0].bytes, original.buffer);
    assert.equal(messages[0].namespace, "test-namespace");
    assert.deepEqual([...(await workerStore.read("valid-key"))], [7]);
    worker.postMessage = (message) =>
      queueMicrotask(() =>
        worker.onmessage({
          data: { id: message.id, ok: false, name: "QuotaExceededError", message: "Full" },
        }),
      );
    await assert.rejects(
      workerStore.write("another", original),
      (error) => error.name === "QuotaExceededError",
    );
    worker.onerror(new Event("error"));
    worker.postMessage = (message) =>
      queueMicrotask(() =>
        worker.onmessage({
          data: { id: message.id, ok: true, bytes: new Uint8Array([7]).buffer },
        }),
      );
    assert.deepEqual(
      [...(await workerStore.read("valid-key"))],
      [7],
      "a later request recreates the worker",
    );
    workerStore.close();
    await assert.rejects(workerStore.read("valid-key"), (error) => error.code === "closed");
    for (const instance of [a, b, repo, isolated]) instance.close();
    await assert.rejects(a.list(), (error) => error.code === "closed");
    const workerBuild = await build({
      entryPoints: ["packages/bedrock/browser/opfs-worker.ts"],
      bundle: true,
      platform: "node",
      format: "esm",
      write: false,
    });
    const { writeSnapshot } = await import(
      `data:text/javascript;base64,${Buffer.from(workerBuild.outputFiles[0].contents).toString("base64")}`
    );
    const written = [];
    let closed = 0,
      flushed = 0,
      truncated = -1;
    await writeSnapshot(
      {
        async createSyncAccessHandle() {
          return {
            write(bytes, { at }) {
              assert.equal(at, written.length);
              written.push(bytes[0]);
              return 1;
            },
            truncate(size) {
              truncated = size;
            },
            flush() {
              flushed++;
            },
            close() {
              closed++;
            },
          };
        },
      },
      new Uint8Array([2, 4, 6]).buffer,
    );
    assert.deepEqual(written, [2, 4, 6], "sync worker handles partial writes");
    assert.equal(truncated, 3);
    assert.equal(flushed, 1);
    assert.equal(closed, 1);
    await assert.rejects(
      writeSnapshot(
        {
          async createSyncAccessHandle() {
            return {
              write() {
                return 0;
              },
              truncate() {},
              flush() {},
              close() {
                closed++;
              },
            };
          },
        },
        new Uint8Array([1]).buffer,
      ),
      /invalid progress/,
    );
    assert.equal(closed, 2, "failed writes still close exclusive handle");
    let writableClosed = false;
    await writeSnapshot(
      {
        async createWritable() {
          return {
            async write(bytes) {
              assert.deepEqual([...new Uint8Array(bytes)], [5]);
            },
            async close() {
              writableClosed = true;
            },
            async abort() {},
          };
        },
      },
      new Uint8Array([5]).buffer,
    );
    assert.equal(writableClosed, true);
    await assert.rejects(
      writeSnapshot({}, new ArrayBuffer(0)),
      (error) => error.name === "NotSupportedError",
    );
    console.log(
      "Project storage verified: immutable snapshots, typed-array offsets, atomic CAS, concurrent writers, partial/quota failures, missing/corrupt recovery, backend pinning, isolation and worker lifecycle.",
    );
  }, 60_000);

  it("demotes new projects from unusable OPFS to IndexedDB", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "opfs-demote" });
    let opfsWrites = 0;
    const opfs = {
      kind: "opfs",
      async write() {
        opfsWrites += 1;
        throw new ProjectStorageError(
          "unavailable",
          "The operation failed for an unknown transient reason (e.g. out of memory).",
        );
      },
      async read() {
        throw new ProjectStorageError("unavailable", "OPFS unavailable");
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
    });
    const saved = await repo.save({
      projectId: "project-private",
      expectedHead: null,
      metadata: { name: "Private Mode Project" },
      bytes: new Uint8Array([1, 2, 3]),
    });
    assert.equal(saved.head.backend, "indexeddb");
    assert.equal(opfsWrites, 1);
    const loaded = await repo.load("project-private");
    assert.deepEqual([...loaded.bytes], [1, 2, 3]);
    assert.equal(loaded.record.head.backend, "indexeddb");
    const second = await repo.save({
      projectId: "project-private-2",
      expectedHead: null,
      metadata: { name: "Second Project" },
      bytes: new Uint8Array([4, 5]),
    });
    assert.equal(second.head.backend, "indexeddb");
    assert.equal(opfsWrites, 1, "session keeps IndexedDB after demotion");
    repo.close();
  });

  function opaqueWorker() {
    const worker = {
      onmessage: null as ((event: MessageEvent) => void) | null,
      onerror: null as ((event: Event) => void) | null,
      onmessageerror: null,
      terminate() {},
      postMessage() {
        queueMicrotask(() => worker.onerror?.(new Event("error")));
      },
    };
    return worker;
  }

  it("maps an exhausted never-loaded OPFS worker write to unavailable", async () => {
    vi.useFakeTimers();
    let creations = 0;
    const store = new OpfsPayloadStore("test", () => {
      creations += 1;
      return opaqueWorker() as unknown as Worker;
    });
    const rejected = assert.rejects(
      store.write("key", new Uint8Array([1])),
      (error: ProjectStorageError) => {
        assert.equal(error.name, "ProjectStorageError");
        assert.equal(error.code, "unavailable");
        assert.deepEqual(error.diagnosticDetails?.opfs, {
          stage: "error",
          workerAnswered: false,
          message: undefined,
          filename: undefined,
          line: undefined,
          column: undefined,
          operation: "write",
          requestId: 2,
        });
        return true;
      },
    );
    await vi.runAllTimersAsync();
    await rejected;
    assert.equal(creations, 2, "the worker script is started twice before giving up");
    store.close();
  });

  it("demotes a new project when OPFS reports a never-loaded worker", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "opfs-never-loaded" });
    let opfsWrites = 0;
    const opfs = {
      kind: "opfs" as const,
      async write() {
        opfsWrites += 1;
        throw new ProjectStorageError("unavailable", "OPFS worker failed", {
          diagnosticDetails: {
            opfs: { stage: "error", operation: "write", workerAnswered: false },
          },
        });
      },
      async read() {
        throw new ProjectStorageError("unavailable", "OPFS worker failed");
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
    });
    const saved = await repo.save({
      projectId: "fresh",
      expectedHead: null,
      metadata: { name: "New project" },
      bytes: new Uint8Array([1, 2, 3]),
    });
    assert.equal(saved.head.backend, "indexeddb");
    assert.equal(opfsWrites, 1);
    const loaded = await repo.load("fresh");
    assert.deepEqual([...loaded.bytes], [1, 2, 3]);
    assert.equal(loaded.record.head.backend, "indexeddb");
    repo.close();
  });

  it("does not switch an existing OPFS project after a never-loaded worker write", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "opfs-pin-existing" });
    const values = new Map<string, Uint8Array>();
    let failWrites = false;
    let opfsWrites = 0;
    let idbWrites = 0;
    const opfs = {
      kind: "opfs" as const,
      async write(id: string, bytes: Uint8Array) {
        opfsWrites += 1;
        if (failWrites) {
          throw new ProjectStorageError("unavailable", "OPFS worker failed", {
            diagnosticDetails: {
              opfs: { stage: "error", operation: "write", workerAnswered: false },
            },
          });
        }
        values.set(id, bytes.slice());
      },
      async read(id: string) {
        const bytes = values.get(id);
        if (!bytes) throw new ProjectStorageError("corrupt", "Missing");
        return bytes;
      },
      async remove() {},
    };
    const indexeddb = {
      kind: "indexeddb" as const,
      async write(id: string, bytes: Uint8Array) {
        idbWrites += 1;
        await catalog.write(id, bytes);
      },
      async read(id: string) {
        return catalog.read(id);
      },
      async remove(id: string) {
        return catalog.remove(id);
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb },
      preferredBackend: "opfs",
    });
    const first = await repo.save({
      projectId: "kept",
      expectedHead: null,
      metadata: { name: "Existing project" },
      bytes: new Uint8Array([9]),
    });
    assert.equal(first.head.backend, "opfs");
    failWrites = true;
    await assert.rejects(
      repo.save({
        projectId: "kept",
        expectedHead: first.head.id,
        metadata: { name: "Existing project" },
        bytes: new Uint8Array([8]),
      }),
      (error: ProjectStorageError) => error.code === "unavailable",
    );
    assert.equal((await catalog.get("kept"))!.head.id, first.head.id);
    assert.equal((await catalog.get("kept"))!.head.backend, "opfs");
    assert.deepEqual([...(await repo.load("kept"))!.bytes], [9]);
    assert.equal(idbWrites, 0, "existing OPFS projects are not copied into IndexedDB");
    assert.equal(opfsWrites, 2);
    repo.close();
  });

  it("does not demote a new project for quota or I/O failures after the worker ran", async () => {
    for (const failure of [
      new ProjectStorageError("io", "OPFS worker failed", {
        diagnosticDetails: {
          opfs: { stage: "messageerror", operation: "write", workerAnswered: false },
        },
      }),
      new DOMException("Full", "QuotaExceededError"),
    ]) {
      const factory = new IDBFactory();
      const catalog = new IndexedDbProjectStorage({
        factory,
        databaseName: `opfs-no-demote-${failure.name}`,
      });
      let idbWrites = 0;
      const opfs = {
        kind: "opfs" as const,
        async write() {
          throw failure;
        },
        async read() {
          throw new ProjectStorageError("corrupt", "Missing");
        },
      };
      const indexeddb = {
        kind: "indexeddb" as const,
        async write(id: string, bytes: Uint8Array) {
          idbWrites += 1;
          await catalog.write(id, bytes);
        },
        async read(id: string) {
          return catalog.read(id);
        },
        async remove(id: string) {
          return catalog.remove(id);
        },
      };
      const repo = new ProjectRepository({
        makeId: randomId,
        now: Date.now,
        checksum: sha256Hex,
        catalog,
        stores: { opfs, indexeddb },
        preferredBackend: "opfs",
      });
      await assert.rejects(
        repo.save({
          projectId: "new-project",
          expectedHead: null,
          metadata: { name: "New project" },
          bytes: new Uint8Array([1]),
        }),
      );
      assert.equal(await catalog.get("new-project"), null);
      assert.equal(idbWrites, 0, `${failure.name} must not create an IndexedDB copy`);
      repo.close();
    }
  });

  it("heals an existing project on save when all prior OPFS payloads are missing or corrupt", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "opfs-heal-missing" });
    const values = new Map<string, Uint8Array>();
    const opfs = {
      kind: "opfs" as const,
      async write(id: string, bytes: Uint8Array) {
        values.set(id, bytes.slice());
      },
      async read(id: string) {
        const bytes = values.get(id);
        if (!bytes)
          throw new ProjectStorageError(
            "corrupt",
            "A requested file or directory could not be found at the time an operation was processed.",
          );
        return bytes;
      },
      async remove(id: string) {
        values.delete(id);
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
      exclusive: (operation) => operation(),
    });

    // Two-generation project where both head and previous OPFS files disappeared.
    const first = await repo.save({
      projectId: "evicted-two-gen",
      expectedHead: null,
      metadata: { name: "Sprite A" },
      bytes: new Uint8Array([1, 2, 3]),
    });
    const second = await repo.save({
      projectId: "evicted-two-gen",
      expectedHead: first.head.id,
      metadata: { name: "Sprite A" },
      bytes: new Uint8Array([4, 5, 6]),
    });
    values.clear();
    await assert.rejects(
      repo.load("evicted-two-gen"),
      (error: ProjectStorageError) => error.code === "corrupt",
    );

    const healed = await repo.save({
      projectId: "evicted-two-gen",
      expectedHead: second.head.id,
      metadata: { name: "Sprite A" },
      bytes: new Uint8Array([7, 8, 9]),
    });
    assert.equal(healed.previous, undefined, "unreadable predecessors are dropped when healing");
    assert.equal(healed.head.backend, "opfs", "existing project stays pinned to OPFS");
    const loadedHealed = await repo.load("evicted-two-gen");
    assert.deepEqual([...loadedHealed!.bytes], [7, 8, 9]);
    assert.equal(loadedHealed!.recovered, false);

    // Single-generation project where head disappeared, plus Save As reuse from a corrupt source.
    const single = await repo.save({
      projectId: "evicted-single",
      expectedHead: null,
      metadata: { name: "Sprite B" },
      bytes: new Uint8Array([10, 11]),
    });
    values.delete(single.head.id);
    const copied = await repo.save({
      projectId: "copy-from-corrupt",
      expectedHead: null,
      reuseFromProjectId: "evicted-single",
      metadata: { name: "Sprite B Copy" },
      bytes: new Uint8Array([10, 11]),
    });
    assert.deepEqual([...(await repo.load(copied.projectId))!.bytes], [10, 11]);

    const healedSingle = await repo.save({
      projectId: "evicted-single",
      expectedHead: single.head.id,
      metadata: { name: "Sprite B" },
      bytes: new Uint8Array([12, 13]),
    });
    assert.equal(healedSingle.previous, undefined);
    assert.deepEqual([...(await repo.load("evicted-single"))!.bytes], [12, 13]);

    repo.close();
  });

  it("still rejects saves when loading an existing project fails with non-corrupt storage errors", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "opfs-non-corrupt-read" });
    const values = new Map<string, Uint8Array>();
    let readError: Error | null = null;
    const opfs = {
      kind: "opfs" as const,
      async write(id: string, bytes: Uint8Array) {
        values.set(id, bytes.slice());
      },
      async read(id: string) {
        if (readError) throw readError;
        const bytes = values.get(id);
        if (!bytes) throw new ProjectStorageError("corrupt", "Missing");
        return bytes;
      },
      async remove(id: string) {
        values.delete(id);
      },
    };
    const repo = new ProjectRepository({
      makeId: randomId,
      now: Date.now,
      checksum: sha256Hex,
      catalog,
      stores: { opfs, indexeddb: catalog },
      preferredBackend: "opfs",
    });

    const saved = await repo.save({
      projectId: "permission-project",
      expectedHead: null,
      metadata: { name: "Permission Test" },
      bytes: new Uint8Array([1, 2]),
    });
    readError = new DOMException("Denied", "NotAllowedError");
    await assert.rejects(
      repo.save({
        projectId: "permission-project",
        expectedHead: saved.head.id,
        metadata: { name: "Permission Test" },
        bytes: new Uint8Array([3, 4]),
      }),
      (error: Error) => error.name === "NotAllowedError",
    );
    repo.close();
  });

  it("preserves published head and avoids CAS desync when WebKit suspends the Web Lock mid-save", async () => {
    const factory = new IDBFactory();
    const catalog = new IndexedDbProjectStorage({ factory, databaseName: "safari-lock-suspend" });
    const values = new Map<string, Uint8Array>();
    let removedPayloads: string[] = [];
    const opfs = {
      kind: "opfs" as const,
      async write(id: string, bytes: Uint8Array) {
        values.set(id, bytes.slice());
      },
      async read(id: string) {
        const bytes = values.get(id);
        if (!bytes) throw new ProjectStorageError("corrupt", "Missing");
        return bytes;
      },
      async remove(id: string) {
        removedPayloads.push(id);
        values.delete(id);
      },
    };

    let abortNextLock = false;
    let lockRequests = 0;
    let rejectActiveLock: ((reason?: unknown) => void) | null = null;
    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, _options: unknown, callback: () => Promise<unknown>) => {
          lockRequests++;
          if (!abortNextLock) return callback();
          abortNextLock = false;
          const inner = callback();
          return new Promise((resolve, reject) => {
            rejectActiveLock = reject;
            inner.then(resolve, reject);
          });
        },
      },
    });

    try {
      const { createExclusiveLock } = await import("@xprite/bedrock/browser/exclusive-lock");
      const exclusive = createExclusiveLock("test-safari-suspend");
      const originalPublish = catalog.publish.bind(catalog);
      const originalWrite = opfs.write.bind(opfs);

      // Case 1: Lock aborts AFTER catalog.publish commits (during post-publish GC).
      catalog.publish = async (record, expectedHead) => {
        await originalPublish(record, expectedHead);
        if (rejectActiveLock) {
          const reject = rejectActiveLock;
          rejectActiveLock = null;
          reject(
            new DOMException(
              "Promise was rejected because the browsing context is going away",
              "AbortError",
            ),
          );
        }
      };

      const repo = new ProjectRepository({
        makeId: randomId,
        now: Date.now,
        checksum: sha256Hex,
        catalog,
        stores: { opfs, indexeddb: catalog },
        preferredBackend: "opfs",
        exclusive,
      });

      const first = await repo.save({
        projectId: "safari-doc",
        expectedHead: null,
        metadata: { name: "Sprite" },
        bytes: new Uint8Array([1, 2, 3]),
      });

      abortNextLock = true;
      removedPayloads = [];
      const second = await repo.save({
        projectId: "safari-doc",
        expectedHead: first.head.id,
        metadata: { name: "Sprite" },
        bytes: new Uint8Array([4, 5, 6]),
      });
      assert.notEqual(second.head.id, first.head.id);
      assert.equal(
        removedPayloads.length,
        0,
        "must skip shared-payload GC after losing exclusive lock",
      );

      // Next save using second.head.id must NOT hit a phantom CAS conflict.
      catalog.publish = originalPublish;
      const third = await repo.save({
        projectId: "safari-doc",
        expectedHead: second.head.id,
        metadata: { name: "Sprite" },
        bytes: new Uint8Array([7, 8, 9]),
      });
      assert.notEqual(third.head.id, second.head.id);

      // Case 2: Lock aborts BEFORE catalog.publish (during OPFS write) -> aborts cleanly,
      // cleans up unpublished payload, retries under a fresh lock, and commits without conflict.
      let publishCallsDuringRetry = 0;
      let abortedPayloadId: string | null = null;
      catalog.publish = async (record, expectedHead) => {
        publishCallsDuringRetry++;
        return originalPublish(record, expectedHead);
      };
      opfs.write = async (id, bytes) => {
        await originalWrite(id, bytes);
        if (rejectActiveLock) {
          abortedPayloadId = id;
          const reject = rejectActiveLock;
          rejectActiveLock = null;
          reject(
            new DOMException(
              "Promise was rejected because the browsing context is going away",
              "AbortError",
            ),
          );
        }
      };

      abortNextLock = true;
      removedPayloads = [];
      const beforeRetryRequests = lockRequests;
      const fourth = await repo.save({
        projectId: "safari-doc",
        expectedHead: third.head.id,
        metadata: { name: "Sprite" },
        bytes: new Uint8Array([10, 11, 12]),
      });
      assert.equal(
        publishCallsDuringRetry,
        1,
        "aborted pre-publish attempt must not touch catalog before retry",
      );
      assert.equal(lockRequests, beforeRetryRequests + 2, "retried once under a fresh Web Lock");
      assert.ok(
        abortedPayloadId && removedPayloads.includes(abortedPayloadId),
        "cleaned up unpublished payload from aborted attempt",
      );
      assert.ok(
        removedPayloads.includes(second.head.id),
        "successful retry still garbage-collected the superseded predecessor",
      );
      assert.deepEqual([...(await repo.load("safari-doc"))!.bytes], [10, 11, 12]);

      // Case 3: Real multi-tab conflict during suspension must still reject with conflict.
      opfs.write = async (id, bytes) => {
        await originalWrite(id, bytes);
        if (rejectActiveLock) {
          const reject = rejectActiveLock;
          rejectActiveLock = null;
          // Simulate another tab publishing a newer snapshot while this tab was suspended.
          await originalPublish(
            {
              projectId: "safari-doc",
              metadata: { name: "Sprite (Other Tab)" },
              head: {
                id: "other-tab-head",
                backend: "opfs",
                size: 3,
                checksum: await sha256Hex(new Uint8Array([99, 98, 97])),
              },
              previous: fourth.head,
              updatedAt: Date.now(),
            },
            fourth.head.id,
          );
          reject(
            new DOMException(
              "Promise was rejected because the browsing context is going away",
              "AbortError",
            ),
          );
        }
      };

      abortNextLock = true;
      await assert.rejects(
        repo.save({
          projectId: "safari-doc",
          expectedHead: fourth.head.id,
          metadata: { name: "Sprite" },
          bytes: new Uint8Array([13, 14, 15]),
        }),
        (error: ProjectStorageError) => error.code === "conflict",
      );

      repo.close();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

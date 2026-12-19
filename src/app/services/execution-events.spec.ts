import { TestBed } from "@angular/core/testing";
import { afterEach, expect, it, vi } from "vitest";
import { ExecutionEvents } from "./execution-events";
import { LiveAdapter } from "./live-adapter";
import { ApiErrorRouter } from "./global-exception-handler";

const id = "8b8d777b-1234-4321-aaaa-987654321000";
const href = `https://service.example/api/test/events/${id}`;
const event = (name: string, payload: unknown) =>
  `event:${name}\ndata:${JSON.stringify(payload)}\n\n`;
const stream = (text: string) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
const chunkedStream = (parts: Uint8Array[]) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(part);
        controller.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

it("emits a completed lifecycle when assertions fail but execution completes — received equals 2 entries", async () => {
  const send = vi.fn().mockResolvedValue(
    stream(
      event("test.started", { executionId: id, status: "RUNNING" }) +
        event("test.completed", {
          executionId: id,
          status: "COMPLETED",
          outcome: "TEST_COMPLETED",
          testRunId: 42,
          resultIndicator: "FAILURE",
        }),
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);

  expect(received).toEqual([
    { kind: "started", executionId: id },
    {
      kind: "completed",
      executionId: id,
      outcome: "TEST_COMPLETED",
      testRunId: 42,
    },
  ]);
});

it("emits a completed lifecycle when assertions fail but execution completes — send call count equals 1", async () => {
  const send = vi.fn().mockResolvedValue(
    stream(
      event("test.started", { executionId: id, status: "RUNNING" }) +
        event("test.completed", {
          executionId: id,
          status: "COMPLETED",
          outcome: "TEST_COMPLETED",
          testRunId: 42,
          resultIndicator: "FAILURE",
        }),
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);

  expect(send.mock.calls.length).toEqual(1);
});

it("emits a completed lifecycle when assertions fail but execution completes — request options redirect equals manual", async () => {
  const send = vi.fn().mockResolvedValue(
    stream(
      event("test.started", { executionId: id, status: "RUNNING" }) +
        event("test.completed", {
          executionId: id,
          status: "COMPLETED",
          outcome: "TEST_COMPLETED",
          testRunId: 42,
          resultIndicator: "FAILURE",
        }),
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  expect(requestOptions.redirect).toEqual("manual");
});

it("emits a completed lifecycle when assertions fail but execution completes — request options credentials equals omit", async () => {
  const send = vi.fn().mockResolvedValue(
    stream(
      event("test.started", { executionId: id, status: "RUNNING" }) +
        event("test.completed", {
          executionId: id,
          status: "COMPLETED",
          outcome: "TEST_COMPLETED",
          testRunId: 42,
          resultIndicator: "FAILURE",
        }),
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  expect(requestOptions.credentials).toEqual("omit");
});

it("emits a completed lifecycle when assertions fail but execution completes — get result equals", async () => {
  const send = vi.fn().mockResolvedValue(
    stream(
      event("test.started", { executionId: id, status: "RUNNING" }) +
        event("test.completed", {
          executionId: id,
          status: "COMPLETED",
          outcome: "TEST_COMPLETED",
          testRunId: 42,
          resultIndicator: "FAILURE",
        }),
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);
  expect(requestHeaders.get("Authorization")).toEqual(null);
});

it("sanitizes technical event internals and does not invent a persisted link", async () => {
  const malicious = {
    executionId: id,
    status: "FAILED",
    outcome: "TECHNICAL_FAILURE",
    error: {
      code: "TECHNICAL_FAILURE",
      message: "private exception",
      stacktrace: "private trace",
      problematicElement: "secret-bearing value",
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(stream(event("test.failed", malicious))),
  );
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(received).toEqual([
    {
      kind: "failed",
      executionId: id,
      outcome: "TECHNICAL_FAILURE",
      error: {
        code: "TECHNICAL_FAILURE",
        message: "Test execution could not be completed.",
      },
    },
  ]);
});

it("keeps a persisted result link only when it is on the configured service origin", async () => {
  const payload = {
    executionId: id,
    status: "FAILED",
    outcome: "TECHNICAL_FAILURE",
    error: { code: "TECHNICAL_FAILURE", message: "private exception" },
    links: { result: { href: "https://service.example/api/testruns/1/2/42" } },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(stream(event("test.failed", payload))),
  );
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(received[0]).toMatchObject({
    kind: "failed",
    result: "https://service.example/api/testruns/1/2/42",
    links: { result: "https://service.example/api/testruns/1/2/42" },
  });
});

it("rejects a persisted result link pointing at another origin", async () => {
  const payload = {
    executionId: id,
    status: "FAILED",
    outcome: "TECHNICAL_FAILURE",
    error: { code: "TECHNICAL_FAILURE", message: "private exception" },
    links: { result: { href: "https://attacker.example/steal" } },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(stream(event("test.failed", payload))),
  );
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  await expect(async () => {
    for await (const item of events.follow(
      id,
      href,
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  }).rejects.toMatchObject({ kind: "origin" });
});

it("rejects a redirect before streaming without following its Location — failure kind equals redirect", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(null, {
      status: 302,
      headers: { Location: "https://attacker.example/steal" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  let failure: { kind?: string; status?: number } = {};
  try {
    for await (const item of events.follow(
      id,
      href,
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch (error) {
    failure = error as { kind: string; status: number };
  }
  expect(failure.kind).toEqual("redirect");
});

it("rejects a redirect before streaming without following its Location — failure status equals 302", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(null, {
      status: 302,
      headers: { Location: "https://attacker.example/steal" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  let failure: { kind?: string; status?: number } = {};
  try {
    for await (const item of events.follow(
      id,
      href,
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch (error) {
    failure = error as { kind: string; status: number };
  }
  expect(failure.status).toEqual(302);
});

it("rejects a redirect before streaming without following its Location — send call count equals 1", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(null, {
      status: 302,
      headers: { Location: "https://attacker.example/steal" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  try {
    for await (const item of events.follow(
      id,
      href,
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch {}
  expect(send.mock.calls.length).toEqual(1);
});

it("rejects an off-service stream link before requesting credentials — failure kind equals origin", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  let failure: { kind?: string } = {};
  try {
    for await (const item of events.follow(
      id,
      "https://attacker.example/stream",
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch (error) {
    failure = error as { kind: string };
  }
  expect(failure.kind).toEqual("origin");
});

it("rejects an off-service stream link before requesting credentials — send call count equals 0", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  try {
    for await (const item of events.follow(
      id,
      "https://attacker.example/stream",
      new AbortController().signal,
    )) {
      throw Error(`Unexpected ${item.kind}`);
    }
  } catch {}
  expect(send.mock.calls.length).toEqual(0);
});

it("reconnects a prematurely closed stream and suppresses duplicate started events — map result equals 2 entries", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      stream(event("test.started", { executionId: id, status: "RUNNING" })),
    )
    .mockResolvedValueOnce(
      stream(
        event("test.started", { executionId: id, status: "RUNNING" }) +
          event("test.failed", {
            executionId: id,
            status: "FAILED",
            outcome: "TECHNICAL_FAILURE",
            error: {
              code: "TECHNICAL_FAILURE",
              message: "Test execution could not be completed.",
            },
          }),
      ),
    );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(received.map((item) => item.kind)).toEqual(["started", "failed"]);
});

it("reconnects a prematurely closed stream and suppresses duplicate started events — send call count equals 2", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(
      stream(event("test.started", { executionId: id, status: "RUNNING" })),
    )
    .mockResolvedValueOnce(
      stream(
        event("test.started", { executionId: id, status: "RUNNING" }) +
          event("test.failed", {
            executionId: id,
            status: "FAILED",
            outcome: "TECHNICAL_FAILURE",
            error: {
              code: "TECHNICAL_FAILURE",
              message: "Test execution could not be completed.",
            },
          }),
      ),
    );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const received = [];
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(send.mock.calls.length).toEqual(2);
});

it("terminates cleanly when cancelled without reconnecting — received equals 0 entries", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const controller = new AbortController();
  controller.abort();
  const received = [];
  for await (const item of events.follow(id, href, controller.signal))
    received.push(item);
  expect(received).toEqual([]);
});

it("terminates cleanly when cancelled without reconnecting — send call count equals 0", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);

  const controller = new AbortController();
  controller.abort();
  const received = [];
  for await (const item of events.follow(id, href, controller.signal))
    received.push(item);
  expect(send.mock.calls.length).toEqual(0);
});

it("does not complete a frame when a CRLF in the middle of data splits across reads — received equals 1 entries", async () => {
  const payload = {
    executionId: id,
    status: "COMPLETED",
    outcome: "TEST_COMPLETED",
    testRunId: 42,
  };
  const wire = `event: test.completed\r\ndata: ${JSON.stringify(payload)}\r\n\r\n`;
  const bytes = new TextEncoder().encode(wire);
  const boundary = wire.indexOf("\r\n") + 1;
  const send = vi
    .fn()
    .mockResolvedValue(
      chunkedStream([
        bytes.slice(0, boundary),
        bytes.slice(boundary, boundary + 1),
        bytes.slice(boundary + 1),
      ]),
    );
  vi.stubGlobal("fetch", send);
  const received = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(received).toEqual([
    {
      kind: "completed",
      executionId: id,
      outcome: "TEST_COMPLETED",
      testRunId: 42,
    },
  ]);
});

it("does not complete a frame when a CRLF in the middle of data splits across reads — send call count equals 1", async () => {
  const payload = {
    executionId: id,
    status: "COMPLETED",
    outcome: "TEST_COMPLETED",
    testRunId: 42,
  };
  const wire = `event: test.completed\r\ndata: ${JSON.stringify(payload)}\r\n\r\n`;
  const bytes = new TextEncoder().encode(wire);
  const boundary = wire.indexOf("\r\n") + 1;
  const send = vi
    .fn()
    .mockResolvedValue(
      chunkedStream([
        bytes.slice(0, boundary),
        bytes.slice(boundary, boundary + 1),
        bytes.slice(boundary + 1),
      ]),
    );
  vi.stubGlobal("fetch", send);
  const received = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item);
  expect(send.mock.calls.length).toEqual(1);
});

it("decodes UTF-8 codepoints split across byte chunks without losing frame boundaries", async () => {
  const payload = {
    executionId: id,
    status: "RUNNING",
    message: "Überprüfung",
  };
  const wire =
    `${event("test.started", payload).replace(/\n/g, "\r\n")}` +
    event("test.terminal", {
      executionId: id,
      status: "COMPLETED",
      outcome: "TEST_COMPLETED",
      testRunId: 42,
    }).replace(/\n/g, "\r\n");
  const bytes = new TextEncoder().encode(wire);
  const split = bytes.indexOf(0xc3) + 1;
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        chunkedStream([
          bytes.slice(0, split),
          bytes.slice(split, split + 1),
          bytes.slice(split + 1),
        ]),
      ),
  );
  const received = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: "https://service.example/tenant" },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: {
          handleBackendResponse: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
  });
  const events = TestBed.inject(ExecutionEvents);
  for await (const item of events.follow(
    id,
    href,
    new AbortController().signal,
  ))
    received.push(item.kind);
  expect(received).toEqual(["started", "completed"]);
});

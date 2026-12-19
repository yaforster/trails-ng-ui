import { TestBed } from "@angular/core/testing";
import { expect, it, vi } from "vitest";
import { Browser } from "../generated/hateoas/types.gen";
import { ApiTransport } from "./api-transport";
import { ExecutionEvents } from "./execution-events";
import { TestPlanExecution } from "./test-plan-execution";
import { WorkspaceContext } from "./workspace-context";

it.each([
  ["SUCCESS", "Test run passed.", "success"],
  ["FAILURE", "Test run failed.", "danger"],
  ["PARTIAL_SUCCESS", "Test run completed with partial success.", "warning"],
] as const)(
  "reports the persisted %s result after the terminal event",
  async (indicator, message, kind) => {
    const id = "8b8d777b-1234-4321-aaaa-987654321000";
    const request = vi
      .fn()
      .mockResolvedValueOnce({
        status: 202,
        data: {
          executions: [
            {
              testPlanID: 1,
              executionId: id,
              _links: { events: { href: "/events" } },
            },
          ],
        },
      })
      .mockResolvedValueOnce({ data: { indicator } });
    const follow = vi.fn(async function* () {
      yield { kind: "started" as const, executionId: id };
      yield {
        kind: "completed" as const,
        executionId: id,
        outcome: "TEST_COMPLETED" as const,
        testRunId: 1,
        result: "https://example.test/result",
      };
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiTransport, useValue: { request } },
        { provide: ExecutionEvents, useValue: { follow } },
      ],
    });
    const service = TestBed.inject(TestPlanExecution);
    await service.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
    await vi.waitFor(() => {
      if (service.notices()[0]?.message !== message) {
        throw new Error("The terminal execution notice has not arrived yet.");
      }
    });
    const notice = service.notices()[0];
    const resultRequest = request.mock.calls.at(-1)?.[0];
    expect({ notice, resultRequest }).toEqual({
      notice: { id, message, kind },
      resultRequest: {
        href: "https://example.test/result",
        signal: expect.any(AbortSignal),
      },
    });
  },
);

it("reports technical failure from the terminal event", async () => {
  const id = "8b8d777b-1234-4321-aaaa-987654321000";
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ApiTransport,
        useValue: {
          request: vi.fn().mockResolvedValue({
            status: 202,
            data: {
              executions: [
                {
                  testPlanID: 1,
                  executionId: id,
                  _links: { events: { href: "/events" } },
                },
              ],
            },
          }),
        },
      },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield {
              kind: "failed",
              executionId: id,
              outcome: "TECHNICAL_FAILURE",
              error: { code: "TECHNICAL_FAILURE", message: "failed" },
            };
          },
        },
      },
    ],
  });
  const service = TestBed.inject(TestPlanExecution);
  await service.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() => expect(service.notices()[0].kind).toBe("danger"));
});

it("starts each accepted plan as an independently monitored execution — notices result has length 2", async () => {
  const firstExecution = "execution-one";
  const secondExecution = "execution-two";
  const request = vi.fn().mockResolvedValue({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: firstExecution,
          _links: { events: { href: "/events/one" } },
        },
        {
          testPlanID: 2,
          executionId: secondExecution,
          _links: { events: { href: "/events/two" } },
        },
      ],
    },
  });
  const follow = vi.fn(async function* (id: string, href: string) {
    if (!href) throw new Error("An event stream link is required.");
    yield {
      kind: "failed" as const,
      executionId: id,
      outcome: "TECHNICAL_FAILURE" as const,
    };
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: ExecutionEvents, useValue: { follow } },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({
    testPlanIDs: [1, 2],
    browsersToTest: [Browser.CHROME],
  });
  await vi.waitFor(() => expect(execution.notices()).toHaveLength(2));
});

it("starts each accepted plan as an independently monitored execution — parse result includes test plan ids", async () => {
  const firstExecution = "execution-one";
  const secondExecution = "execution-two";
  const request = vi.fn().mockResolvedValue({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: firstExecution,
          _links: { events: { href: "/events/one" } },
        },
        {
          testPlanID: 2,
          executionId: secondExecution,
          _links: { events: { href: "/events/two" } },
        },
      ],
    },
  });
  const follow = vi.fn(async function* (id: string, href: string) {
    if (!href) throw new Error("An event stream link is required.");
    yield {
      kind: "failed" as const,
      executionId: id,
      outcome: "TECHNICAL_FAILURE" as const,
    };
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: ExecutionEvents, useValue: { follow } },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({
    testPlanIDs: [1, 2],
    browsersToTest: [Browser.CHROME],
  });
  expect(JSON.parse(request.mock.calls[0][0].body as string)).toMatchObject({
    testPlanIDs: [1, 2],
  });
});

it("starts each accepted plan as an independently monitored execution — map result equals 2 entries", async () => {
  const firstExecution = "execution-one";
  const secondExecution = "execution-two";
  const request = vi.fn().mockResolvedValue({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: firstExecution,
          _links: { events: { href: "/events/one" } },
        },
        {
          testPlanID: 2,
          executionId: secondExecution,
          _links: { events: { href: "/events/two" } },
        },
      ],
    },
  });
  const follow = vi.fn(async function* (id: string, href: string) {
    if (!href) throw new Error("An event stream link is required.");
    yield {
      kind: "failed" as const,
      executionId: id,
      outcome: "TECHNICAL_FAILURE" as const,
    };
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: ExecutionEvents, useValue: { follow } },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({
    testPlanIDs: [1, 2],
    browsersToTest: [Browser.CHROME],
  });
  expect(follow.mock.calls.map(([id, href]) => [id, href])).toEqual([
    [firstExecution, "/events/one"],
    [secondExecution, "/events/two"],
  ]);
});

it("provides a scoped result link from the persisted result after completion", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "execution",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockResolvedValueOnce({
      data: { id: 42, applicationId: 7, stageId: 9, indicator: "SUCCESS" },
    });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", result: "/result" };
          },
        },
      },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() =>
    expect(execution.notices()[0].resultRoute).toEqual([
      "/test-results",
      7,
      9,
      42,
    ]),
  );
});

it("offers the persisted result after a technical failure", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "execution",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockResolvedValueOnce({
      data: { id: 42, applicationId: 7, stageId: 9, indicator: "FAILURE" },
    });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "failed", result: "/result" };
          },
        },
      },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() =>
    expect(execution.notices()[0]).toMatchObject({
      kind: "danger",
      resultRoute: ["/test-results", 7, 9, 42],
    }),
  );
});

it("keeps the technical failure message if its persisted result cannot be loaded", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "execution",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockRejectedValueOnce(Error("unavailable"));
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "failed", result: "/result" };
          },
        },
      },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() =>
    expect(execution.notices()[0]).toMatchObject({
      kind: "danger",
      message: "Test execution failed due to a technical error.",
    }),
  );
});

it("uses the original context and event ID when the completion has no result link — notice includes kind danger, result route", async () => {
  let accept!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    accept = resolve;
  });
  const request = vi
    .fn()
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce({ data: { indicator: "FAILURE" } });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", testRunId: 42 };
          },
        },
      },
    ],
  });
  const context = TestBed.inject(WorkspaceContext);
  context.select(7, 9);
  const execution = TestBed.inject(TestPlanExecution);
  const started = execution.start({
    testPlanIDs: [1],
    browsersToTest: [Browser.CHROME],
  });
  context.select(2, 3);
  accept({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: "execution",
          _links: { events: { href: "/events" } },
        },
      ],
    },
  });
  await started;
  await vi.waitFor(() => {
    if (!execution.notices()[0]?.resultRoute) {
      throw new Error("The persisted result has not produced a notice yet.");
    }
  });
  const notice = execution.notices()[0];

  expect(notice).toMatchObject({
    kind: "danger",
    resultRoute: ["/test-results", 7, 9, 42],
  });
});

it("uses the original context and event ID when the completion has no result link — result request includes path /api/testruns/7/9/42, signal", async () => {
  let accept!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    accept = resolve;
  });
  const request = vi
    .fn()
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce({ data: { indicator: "FAILURE" } });
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", testRunId: 42 };
          },
        },
      },
    ],
  });
  const context = TestBed.inject(WorkspaceContext);
  context.select(7, 9);
  const execution = TestBed.inject(TestPlanExecution);
  const started = execution.start({
    testPlanIDs: [1],
    browsersToTest: [Browser.CHROME],
  });
  context.select(2, 3);
  accept({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: "execution",
          _links: { events: { href: "/events" } },
        },
      ],
    },
  });
  await started;
  await vi.waitFor(() => {
    if (!execution.notices()[0]?.resultRoute) {
      throw new Error("The persisted result has not produced a notice yet.");
    }
  });

  const resultRequest = request.mock.calls.at(-1)?.[0];
  expect(resultRequest).toMatchObject({
    path: "/api/testruns/7/9/42",
    signal: expect.any(AbortSignal),
  });
});

it("keeps a result link when the completed run cannot be fetched", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "execution",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockRejectedValueOnce(Error("unavailable"));
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", testRunId: 42 };
          },
        },
      },
    ],
  });
  TestBed.inject(WorkspaceContext).select(7, 9);
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() =>
    expect(execution.notices()[0]).toMatchObject({
      kind: "warning",
      resultRoute: ["/test-results", 7, 9, 42],
    }),
  );
});

it("does not resume monitoring when an acceptance arrives after session cleanup — follow call count equals 0", async () => {
  let accept!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    accept = resolve;
  });
  const follow = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ApiTransport,
        useValue: { request: vi.fn().mockReturnValue(pending) },
      },
      { provide: ExecutionEvents, useValue: { follow } },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  const started = execution.start({
    testPlanIDs: [1],
    browsersToTest: [Browser.CHROME],
  });
  execution.clear();
  accept({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: "old",
          _links: { events: { href: "/events" } },
        },
      ],
    },
  });
  await started;
  expect(follow.mock.calls.length).toEqual(0);
});

it("does not resume monitoring when an acceptance arrives after session cleanup — notices result equals 0 entries", async () => {
  let accept!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    accept = resolve;
  });
  const follow = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ApiTransport,
        useValue: { request: vi.fn().mockReturnValue(pending) },
      },
      { provide: ExecutionEvents, useValue: { follow } },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  const started = execution.start({
    testPlanIDs: [1],
    browsersToTest: [Browser.CHROME],
  });
  execution.clear();
  accept({
    status: 202,
    data: {
      executions: [
        {
          testPlanID: 1,
          executionId: "old",
          _links: { events: { href: "/events" } },
        },
      ],
    },
  });
  await started;
  expect(execution.notices()).toEqual([]);
});

it("aborts monitoring and suppresses a late result after session cleanup — signal aborted equals true", async () => {
  let finish!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "old",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockReturnValueOnce(pending);
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", result: "/result" };
          },
        },
      },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() => {
    if (request.mock.calls.length < 2) {
      throw new Error("The result request has not started yet.");
    }
  });
  const signal = request.mock.calls[1][0].signal as AbortSignal;
  execution.clear();
  finish({ data: { indicator: "SUCCESS" } });
  await Promise.resolve();
  expect(signal.aborted).toEqual(true);
});

it("aborts monitoring and suppresses a late result after session cleanup — notices result equals 0 entries", async () => {
  let finish!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      status: 202,
      data: {
        executions: [
          {
            testPlanID: 1,
            executionId: "old",
            _links: { events: { href: "/events" } },
          },
        ],
      },
    })
    .mockReturnValueOnce(pending);
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      {
        provide: ExecutionEvents,
        useValue: {
          follow: async function* () {
            yield { kind: "completed", result: "/result" };
          },
        },
      },
    ],
  });
  const execution = TestBed.inject(TestPlanExecution);
  await execution.start({ testPlanIDs: [1], browsersToTest: [Browser.CHROME] });
  await vi.waitFor(() => {
    if (request.mock.calls.length < 2) {
      throw new Error("The result request has not started yet.");
    }
  });

  execution.clear();
  finish({ data: { indicator: "SUCCESS" } });
  await Promise.resolve();
  expect(execution.notices()).toEqual([]);
});

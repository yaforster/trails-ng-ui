import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { afterEach, expect, it, vi } from "vitest";
import { ApiFailure, ApiTransport, parseProblem } from "./api-transport";
import { LiveAdapter } from "./live-adapter";
import { ApiErrorRouter } from "./global-exception-handler";
import { trustedServiceLink } from "../shared/util/service-endpoint";

const serviceUrl = "https://service.example/tenant";

it("keeps an expected execution-capacity response in the current workflow — failure kind equals http", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/test",
      method: "POST",
      nonFatalStatuses: [503],
    }),
  );

  expect(failure.kind).toEqual("http");
});

it("keeps an expected execution-capacity response in the current workflow — failure status equals 503", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/test",
      method: "POST",
      nonFatalStatuses: [503],
    }),
  );

  expect(failure.status).toEqual(503);
});

it("keeps an expected execution-capacity response in the current workflow — handle backend response call count equals 0", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await captureApiFailure(
    transport.request({
      path: "/api/test",
      method: "POST",
      nonFatalStatuses: [503],
    }),
  );

  expect(handleBackendResponse.mock.calls.length).toEqual(0);
});

it("routes unexpected service-unavailable responses to the error page — failure kind equals http", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({ path: "/api/test" }),
  );

  expect(failure.kind).toEqual("http");
});

it("routes unexpected service-unavailable responses to the error page — failure status equals 503", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({ path: "/api/test" }),
  );

  expect(failure.status).toEqual(503);
});

it("routes unexpected service-unavailable responses to the error page — handle backend response mock calls equals 1 entries", async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(createProblemResponse(503, "SERVER")),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      {
        provide: ApiErrorRouter,
        useValue: { handleBackendResponse: handleBackendResponse },
      },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await captureApiFailure(transport.request({ path: "/api/test" }));

  expect(handleBackendResponse.mock.calls).toEqual([[503, "resource"]]);
});

it.each([
  [undefined, 0],
  [404, 1],
  [500, 1],
  [401, 0],
] as const)(
  "handles discovery status %s without blocking navigation",
  async (status, expectedErrorChecks) => {
    const navigateByUrl = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LiveAdapter,
          useValue: {
            available: false,
            configuration: undefined,
            discoveryFailureStatus: status,
            ensureAvailable: async () => false,
          },
        },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });

    const failure = await captureApiFailure(
      TestBed.inject(ApiTransport).request({ path: "/api/test" }),
    );

    expect({
      kind: failure.kind,
      navigationCount: navigateByUrl.mock.calls.length,
      errorRoute: navigateByUrl.mock.calls[0]?.[0],
    }).toEqual({
      kind: "blocked",
      navigationCount: expectedErrorChecks,
      errorRoute: expectedErrorChecks ? "/error" : undefined,
    });
  },
);

function createProblemResponse(status: number, category: string): Response {
  const body = JSON.stringify({
    type: "about:blank",
    title: "Safe error",
    status,
    category,
  });
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

async function captureApiFailure(
  request: Promise<unknown>,
): Promise<ApiFailure> {
  try {
    await request;
  } catch (error) {
    if (error instanceof ApiFailure) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected the API request to fail.");
}

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

const requestKinds = [
  { kind: "json", method: "GET", response: "json" },
  { kind: "blob", method: "GET", response: "blob" },
  { kind: "multipart", method: "PUT", response: "json" },
  { kind: "events", method: "GET", response: "json" },
] as const;

const redirectDestinations = [
  "https://service.example/again",
  "https://attacker.example/steal",
];

it.each(
  requestKinds.flatMap((requestKind) =>
    redirectDestinations.map((destination) => ({
      ...requestKind,
      destination,
    })),
  ),
)(
  "rejects a $kind redirect to $destination without following it",
  async (testCase) => {
    const send = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { Location: testCase.destination },
      }),
    );
    vi.stubGlobal("fetch", send);
    const request = {
      path: "/api/test",
      method: testCase.method,
      response: testCase.response,
    } as const;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LiveAdapter,
          useValue: {
            available: true,
            configuration: { service: serviceUrl },
            ensureAvailable: async () => true,
          },
        },
        {
          provide: ApiErrorRouter,
          useValue: { handleBackendResponse: vi.fn() },
        },
      ],
    });
    const transport = TestBed.inject(ApiTransport);
    const failure = await captureApiFailure(transport.request(request));
    const requestOptions = send.mock.calls[0][1] as RequestInit;

    expect({
      failure: failure.kind,
      status: failure.status,
      sendCount: send.mock.calls.length,
      redirectMode: requestOptions.redirect,
    }).toEqual({
      failure: "redirect",
      status: 302,
      sendCount: 1,
      redirectMode: "manual",
    });
  },
);

it("rejects a foreign advertised link before sending a request — failure kind equals origin", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({ href: "https://attacker.example/steal" }),
  );

  expect(failure.kind).toEqual("origin");
});

it("rejects a foreign advertised link before sending a request — send call count equals 0", async () => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await captureApiFailure(
    transport.request({ href: "https://attacker.example/steal" }),
  );

  expect(send.mock.calls.length).toEqual(0);
});

it("omits caller-supplied authorization and cookies from a request — request options credentials equals omit", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await transport.request({
    path: "/api/applications",
    headers: { Authorization: "Bearer should-not-be-forwarded" },
  });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  expect(requestOptions.credentials).toEqual("omit");
});

it("omits caller-supplied authorization and cookies from a request — has result equals false", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await transport.request({
    path: "/api/applications",
    headers: { Authorization: "Bearer should-not-be-forwarded" },
  });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);

  expect(requestHeaders.has("Authorization")).toEqual(false);
});

it("returns a successful 201 Location as metadata without requesting it — response data id equals 12", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 201,
      headers: {
        Location: "https://other.example/metadata",
        "Content-Type": "application/json",
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<{ id: number }>({
    path: "/api/applications",
    method: "PUT",
    body: JSON.stringify({ label: "Safe" }),
    headers: { "Content-Type": "application/json" },
  });

  expect(response.data.id).toEqual(12);
});

it("returns a successful 201 Location as metadata without requesting it — response status equals 201", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 201,
      headers: {
        Location: "https://other.example/metadata",
        "Content-Type": "application/json",
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<{ id: number }>({
    path: "/api/applications",
    method: "PUT",
    body: JSON.stringify({ label: "Safe" }),
    headers: { "Content-Type": "application/json" },
  });

  expect(response.status).toEqual(201);
});

it("returns a successful 201 Location as metadata without requesting it — response location equals https://other.example/metadata", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 201,
      headers: {
        Location: "https://other.example/metadata",
        "Content-Type": "application/json",
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<{ id: number }>({
    path: "/api/applications",
    method: "PUT",
    body: JSON.stringify({ label: "Safe" }),
    headers: { "Content-Type": "application/json" },
  });

  expect(response.location).toEqual("https://other.example/metadata");
});

it("returns a successful 201 Location as metadata without requesting it — send call count equals 1", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response('{"id":12}', {
      status: 201,
      headers: {
        Location: "https://other.example/metadata",
        "Content-Type": "application/json",
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await transport.request<{ id: number }>({
    path: "/api/applications",
    method: "PUT",
    body: JSON.stringify({ label: "Safe" }),
    headers: { "Content-Type": "application/json" },
  });

  expect(send.mock.calls.length).toEqual(1);
});

it("returns a downloaded artifact as opaque bytes with its disposition metadata — await response data text equals bytes", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response("bytes", {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'attachment; filename="capture.png"',
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<Blob>({
    path: "/api/artifact",
    response: "blob",
  });

  expect(await response.data.text()).toEqual("bytes");
});

it("returns a downloaded artifact as opaque bytes with its disposition metadata — response content disposition equals attachment; filename=\"capture.png\"", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response("bytes", {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'attachment; filename="capture.png"',
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<Blob>({
    path: "/api/artifact",
    response: "blob",
  });

  expect(response.contentDisposition).toEqual(
    'attachment; filename="capture.png"',
  );
});

it("sends multipart content without inventing a Content-Type boundary — request options body === upload equals true", async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  const upload = new FormData();
  upload.append("file", new Blob(["bytes"]), "capture.png");
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await transport.request({
    path: "/api/capture",
    method: "PUT",
    body: upload,
  });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  expect(requestOptions.body === upload).toEqual(true);
});

it("sends multipart content without inventing a Content-Type boundary — has result equals false", async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  const upload = new FormData();
  upload.append("file", new Blob(["bytes"]), "capture.png");
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  await transport.request({
    path: "/api/capture",
    method: "PUT",
    body: upload,
  });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);

  expect(requestHeaders.has("Content-Type")).toEqual(false);
});

it("accepts a HATEOAS link on the configured service", () => {
  const advertisedLink = "https://service.example/api/thing";

  expect(trustedServiceLink(serviceUrl, advertisedLink)).toBe(advertisedLink);
});

it.each(["https://attacker.example/api/thing", "//attacker.example/api/thing"])(
  "rejects a HATEOAS link outside the configured service: %s",
  (advertisedLink) => {
    expect(() => trustedServiceLink(serviceUrl, advertisedLink)).toThrow();
  },
);

it.each([
  [400, "PROTOCOL"],
  [405, "PROTOCOL"],
  [415, "PROTOCOL"],
  [406, "PROTOCOL"],
  [429, "PROTOCOL"],
  [401, "ACCESS"],
  [403, "ACCESS"],
  [404, "NOT_FOUND"],
  [409, "CONFLICT"],
  [500, "SERVER"],
] as const)(
  "classifies HTTP %i with category %s as a safe API failure",
  (status, category) => {
    const problem = {
      type: "about:blank",
      title: "Safe error",
      status,
      category,
    };

    expect(parseProblem(problem, status)).toMatchObject({
      kind: "http",
      status,
      category,
      violations: [],
    });
  },
);

it("preserves correctable validation details from a user-input problem", () => {
  const violations = [
    { code: "REQUIRED", path: "/label", message: "Enter a label." },
    { code: "DUPLICATE", path: "/action", message: "Choose another." },
  ];
  const problem = {
    type: "about:blank",
    title: "Conflict",
    status: 409,
    category: "USER_INPUT",
    violations,
  };

  expect(parseProblem(problem, 409)).toMatchObject({
    kind: "http",
    violations,
  });
});

it.each([
  {
    body: {
      type: "about:blank",
      title: "Safe",
      status: 405,
      category: "SERVER",
    },
    status: 405,
  },
  {
    body: [{ code: "REQUIRED", path: "/label", message: "secret" }],
    status: 400,
  },
  {
    body: {
      type: "about:blank",
      title: "Bad Request",
      status: 400,
      category: "PROTOCOL",
      violations: [
        {
          code: "REQUEST_INVALID",
          path: "/",
          message: "Correct the request and try again.",
        },
      ],
    },
    status: 400,
  },
])(
  "rejects a malformed problem response with status $status",
  ({ body, status }) => {
    expect(parseProblem(body, status)).toMatchObject({ kind: "malformed" });
  },
);

it("accepts the SDK safe root-level user-input path", () => {
  const problem = {
    type: "about:blank",
    title: "Bad Request",
    status: 400,
    category: "USER_INPUT",
    violations: [
      {
        code: "REQUEST_INVALID",
        path: "/",
        message: "Correct the request and try again.",
      },
    ],
  };

  expect(parseProblem(problem, 400)).toMatchObject({
    kind: "http",
    violations: [{ path: "/" }],
  });
});

it("rejects an HTML page masquerading as a JSON response — failure kind equals malformed", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response("<script>secret</script>", {
      headers: { "Content-Type": "text/html" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({ path: "/api/test" }),
  );

  expect(failure.kind).toEqual("malformed");
});

it("rejects an HTML page masquerading as a JSON response — failure status equals 200", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response("<script>secret</script>", {
      headers: { "Content-Type": "text/html" },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({ path: "/api/test" }),
  );

  expect(failure.status).toEqual(200);
});

it.each([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/bmp",
  "image/webp",
] as const)(
  "accepts SDK screenshot MIME %s as opaque bytes",
  async (contentType) => {
    const send = vi.fn().mockResolvedValue(
      new Response("image-bytes", {
        headers: { "Content-Type": contentType },
      }),
    );
    vi.stubGlobal("fetch", send);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LiveAdapter,
          useValue: {
            available: true,
            configuration: { service: serviceUrl },
            ensureAvailable: async () => true,
          },
        },
        {
          provide: ApiErrorRouter,
          useValue: { handleBackendResponse: vi.fn() },
        },
      ],
    });
    const transport = TestBed.inject(ApiTransport);
    const response = await transport.request<Blob>({
      path: "/api/applications/1/stages/2/elements/3/screenshot",
      response: "blob",
    });

    expect({
      contentType: response.contentType,
      bytes: await response.data.text(),
    }).toEqual({
      contentType,
      bytes: "image-bytes",
    });
  },
);

it("downloads a persisted CSV as opaque bytes", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response("field,value\nid,7\n", {
      headers: {
        "Content-Type": "text/csv;charset=UTF-8",
        "Content-Disposition": 'attachment; filename="report.csv"',
      },
    }),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const response = await transport.request<Blob>({
    path: "/api/testruns/1/2/3/browsers/4/paths/5/artifacts/7",
    response: "blob",
    artifact: true,
  });

  expect(await response.data.text()).toBe("field,value\nid,7\n");
});

it.each([
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
  "application/problem+json",
  "application/json",
] as const)(
  "rejects %s as a successful persisted binary",
  async (contentType) => {
    const send = vi.fn().mockResolvedValue(
      new Response("private diagnostic", {
        headers: { "Content-Type": contentType },
      }),
    );
    vi.stubGlobal("fetch", send);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LiveAdapter,
          useValue: {
            available: true,
            configuration: { service: serviceUrl },
            ensureAvailable: async () => true,
          },
        },
        {
          provide: ApiErrorRouter,
          useValue: { handleBackendResponse: vi.fn() },
        },
      ],
    });
    const transport = TestBed.inject(ApiTransport);
    const failure = await captureApiFailure(
      transport.request({
        path: "/api/artifact",
        response: "blob",
        artifact: true,
      }),
    );

    expect({ kind: failure.kind, status: failure.status }).toEqual({
      kind: "malformed",
      status: 200,
    });
  },
);

it("parses a 400 Problem response before treating it as an artifact — failure kind equals http", async () => {
  const send = vi
    .fn()
    .mockResolvedValue(createProblemResponse(400, "PROTOCOL"));
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.kind).toEqual("http");
});

it("parses a 400 Problem response before treating it as an artifact — failure status equals 400", async () => {
  const send = vi
    .fn()
    .mockResolvedValue(createProblemResponse(400, "PROTOCOL"));
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.status).toEqual(400);
});

it("parses a 400 Problem response before treating it as an artifact — failure category equals PROTOCOL", async () => {
  const send = vi
    .fn()
    .mockResolvedValue(createProblemResponse(400, "PROTOCOL"));
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.category).toEqual("PROTOCOL");
});

it("rejects HTML content disguised as a CSV artifact without exposing bytes — failure instanceof api failure equals true", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(
      "<!doctype html><script>private-provider-diagnostic</script>",
      {
        headers: { "Content-Type": "text/csv" },
      },
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure instanceof ApiFailure).toEqual(true);
});

it("rejects HTML content disguised as a CSV artifact without exposing bytes — failure kind equals malformed", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(
      "<!doctype html><script>private-provider-diagnostic</script>",
      {
        headers: { "Content-Type": "text/csv" },
      },
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.kind).toEqual("malformed");
});

it("rejects HTML content disguised as a CSV artifact without exposing bytes — failure status equals 200", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(
      "<!doctype html><script>private-provider-diagnostic</script>",
      {
        headers: { "Content-Type": "text/csv" },
      },
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.status).toEqual(200);
});

it("rejects HTML content disguised as a CSV artifact without exposing bytes — includes result equals false", async () => {
  const send = vi.fn().mockResolvedValue(
    new Response(
      "<!doctype html><script>private-provider-diagnostic</script>",
      {
        headers: { "Content-Type": "text/csv" },
      },
    ),
  );
  vi.stubGlobal("fetch", send);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LiveAdapter,
        useValue: {
          available: true,
          configuration: { service: serviceUrl },
          ensureAvailable: async () => true,
        },
      },
      { provide: ApiErrorRouter, useValue: { handleBackendResponse: vi.fn() } },
    ],
  });
  const transport = TestBed.inject(ApiTransport);
  const failure = await captureApiFailure(
    transport.request({
      path: "/api/artifact",
      response: "blob",
      artifact: true,
    }),
  );

  expect(failure.message.includes("private-provider-diagnostic")).toEqual(
    false,
  );
});

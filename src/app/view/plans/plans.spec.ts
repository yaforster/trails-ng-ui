import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { afterEach, expect, it, vi } from "vitest";
import { DataManagement } from "../../services/data-management";
import { routes } from "../../app.routes";
import { LiveAdapter } from "../../services/live-adapter";
import { TagManagement } from "../../features/tags/tag-management.service";
import { Plans } from "./plans";

const availableService = {
  provide: LiveAdapter,
  useValue: { ensureAvailable: async () => true },
};

afterEach(() => vi.unstubAllGlobals());

it("shows the latest application when stage requests finish out of order — includes result equals true", async () => {
  let finishFirst!: (catalogue: {
    records: { id: number; label: string }[];
    creationHref: string | null;
  }) => void;
  const firstStages = new Promise<{
    records: { id: number; label: string }[];
    creationHref: string | null;
  }>((resolve) => {
    finishFirst = resolve;
  });
  const stageResponses = new Map<
    number,
    Promise<{
      records: { id: number; label: string }[];
      creationHref: string | null;
    }>
  >([
    [1, firstStages],
    [
      2,
      Promise.resolve({
        records: [{ id: 20, label: "Second stage" }],
        creationHref: null,
      }),
    ],
  ]);
  const stages = vi.fn(
    (id: number) =>
      stageResponses.get(id) ??
      Promise.resolve({ records: [], creationHref: null }),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }, { id: 2 }],
            creationHref: null,
          }),
          stageCatalogue: stages,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create("/data/applications/1");
  await vi.waitFor(() => {
    if (
      stages.mock.calls.some(([applicationId]) => applicationId === 1) === false
    ) {
      throw new Error(
        "The initial application stages have not been requested.",
      );
    }
  });
  await harness.navigateByUrl("/data/applications/2");
  await vi.waitFor(() => {
    if (
      stages.mock.calls.some(([applicationId]) => applicationId === 2) === false
    ) {
      throw new Error("The new application stages have not been requested.");
    }
  });
  finishFirst({
    records: [{ id: 10, label: "First stage" }],
    creationHref: null,
  });
  await firstStages;
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  harness.detectChanges();
  const visibleStages = harness.routeNativeElement?.textContent ?? "";
  expect(visibleStages.includes("Second stage")).toEqual(true);
});

it("shows the latest application when stage requests finish out of order — includes result equals false", async () => {
  let finishFirst!: (catalogue: {
    records: { id: number; label: string }[];
    creationHref: string | null;
  }) => void;
  const firstStages = new Promise<{
    records: { id: number; label: string }[];
    creationHref: string | null;
  }>((resolve) => {
    finishFirst = resolve;
  });
  const stageResponses = new Map<
    number,
    Promise<{
      records: { id: number; label: string }[];
      creationHref: string | null;
    }>
  >([
    [1, firstStages],
    [
      2,
      Promise.resolve({
        records: [{ id: 20, label: "Second stage" }],
        creationHref: null,
      }),
    ],
  ]);
  const stages = vi.fn(
    (id: number) =>
      stageResponses.get(id) ??
      Promise.resolve({ records: [], creationHref: null }),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }, { id: 2 }],
            creationHref: null,
          }),
          stageCatalogue: stages,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create("/data/applications/1");
  await vi.waitFor(() => {
    if (
      stages.mock.calls.some(([applicationId]) => applicationId === 1) === false
    ) {
      throw new Error(
        "The initial application stages have not been requested.",
      );
    }
  });
  await harness.navigateByUrl("/data/applications/2");
  await vi.waitFor(() => {
    if (
      stages.mock.calls.some(([applicationId]) => applicationId === 2) === false
    ) {
      throw new Error("The new application stages have not been requested.");
    }
  });
  finishFirst({
    records: [{ id: 10, label: "First stage" }],
    creationHref: null,
  });
  await firstStages;
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  harness.detectChanges();
  const visibleStages = harness.routeNativeElement?.textContent ?? "";
  expect(visibleStages.includes("First stage")).toEqual(false);
});

it("loads results for the selected stage and filters them by ID — test runs mock calls[0] equals 2 entries", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testRuns = vi.fn().mockResolvedValue([
    {
      id: 42,
      label: "First",
      indicator: "SUCCESS",
      timestamp: "2026-01-01T00:00:00Z",
    },
    {
      id: 73,
      label: "Second",
      indicator: "FAILURE",
      timestamp: "2026-02-01T00:00:00Z",
    },
  ]);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testRuns,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/test-results/applications/1/stages/2",
  );
  await vi.waitFor(() => {
    if (testRuns.mock.calls.length === 0) {
      throw new Error("The selected stage results have not been requested.");
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();

  const search =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      "input[type=search]",
    );
  search!.value = "42";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();

  vi.unstubAllGlobals();
  expect(testRuns.mock.calls[0]).toEqual([1, 2]);
});

it("loads results for the selected stage and filters them by ID — visible before filter includes\"first\" && visible before filter in equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testRuns = vi.fn().mockResolvedValue([
    {
      id: 42,
      label: "First",
      indicator: "SUCCESS",
      timestamp: "2026-01-01T00:00:00Z",
    },
    {
      id: 73,
      label: "Second",
      indicator: "FAILURE",
      timestamp: "2026-02-01T00:00:00Z",
    },
  ]);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testRuns,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/test-results/applications/1/stages/2",
  );
  await vi.waitFor(() => {
    if (testRuns.mock.calls.length === 0) {
      throw new Error("The selected stage results have not been requested.");
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();
  const visibleBeforeFilter = harness.routeNativeElement?.textContent ?? "";
  const search =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      "input[type=search]",
    );
  search!.value = "42";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();

  vi.unstubAllGlobals();
  expect(
    visibleBeforeFilter.includes("First") &&
      visibleBeforeFilter.includes("Second"),
  ).toEqual(true);
});

it("loads results for the selected stage and filters them by ID — includes result equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testRuns = vi.fn().mockResolvedValue([
    {
      id: 42,
      label: "First",
      indicator: "SUCCESS",
      timestamp: "2026-01-01T00:00:00Z",
    },
    {
      id: 73,
      label: "Second",
      indicator: "FAILURE",
      timestamp: "2026-02-01T00:00:00Z",
    },
  ]);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testRuns,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/test-results/applications/1/stages/2",
  );
  await vi.waitFor(() => {
    if (testRuns.mock.calls.length === 0) {
      throw new Error("The selected stage results have not been requested.");
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();

  const search =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      "input[type=search]",
    );
  search!.value = "42";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();
  const visibleAfterFilter = harness.routeNativeElement?.textContent ?? "";
  vi.unstubAllGlobals();
  expect(visibleAfterFilter.includes("First")).toEqual(true);
});

it("loads results for the selected stage and filters them by ID — !visible after filter includes\"second\" equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testRuns = vi.fn().mockResolvedValue([
    {
      id: 42,
      label: "First",
      indicator: "SUCCESS",
      timestamp: "2026-01-01T00:00:00Z",
    },
    {
      id: 73,
      label: "Second",
      indicator: "FAILURE",
      timestamp: "2026-02-01T00:00:00Z",
    },
  ]);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testRuns,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/test-results/applications/1/stages/2",
  );
  await vi.waitFor(() => {
    if (testRuns.mock.calls.length === 0) {
      throw new Error("The selected stage results have not been requested.");
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();

  const search =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      "input[type=search]",
    );
  search!.value = "42";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();
  const visibleAfterFilter = harness.routeNativeElement?.textContent ?? "";
  vi.unstubAllGlobals();
  expect(!visibleAfterFilter.includes("Second")).toEqual(true);
});

it("shows plans matching any selected tag", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testPlanCatalogue = vi.fn().mockResolvedValue({
    records: [
      { id: 11, label: "Login", tags: [{ id: 7, label: "smoke" }] },
      { id: 12, label: "Checkout", tags: [{ id: 8, label: "payments" }] },
      {
        id: 13,
        label: "Account",
        tags: [
          { id: 7, label: "smoke" },
          { id: 8, label: "payments" },
        ],
      },
    ],
    creationHref: null,
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      { provide: TagManagement, useValue: { list: async () => [] } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testPlanCatalogue,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await vi.waitFor(() => expect(testPlanCatalogue).toHaveBeenCalledTimes(1));
  await harness.fixture.whenStable();
  const plans = harness.routeDebugElement!.componentInstance as Plans;
  plans.selectedTagIds.set([7]);
  harness.detectChanges();
  expect(plans.visibleRows().map((row) => row.id)).toEqual([13, 11]);
});

it("shows plans matching every selected tag", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testPlanCatalogue = vi.fn().mockResolvedValue({
    records: [
      { id: 11, label: "Login", tags: [{ id: 7, label: "smoke" }] },
      { id: 12, label: "Checkout", tags: [{ id: 8, label: "payments" }] },
      {
        id: 13,
        label: "Account",
        tags: [
          { id: 7, label: "smoke" },
          { id: 8, label: "payments" },
        ],
      },
    ],
    creationHref: null,
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      { provide: TagManagement, useValue: { list: async () => [] } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testPlanCatalogue,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await vi.waitFor(() => expect(testPlanCatalogue).toHaveBeenCalledTimes(1));
  await harness.fixture.whenStable();
  const plans = harness.routeDebugElement!.componentInstance as Plans;
  plans.selectedTagIds.set([7]);
  harness.detectChanges();
  plans.selectedTagIds.set([7, 8]);
  plans.tagMatch.set("ALL");
  harness.detectChanges();
  expect(plans.visibleRows().map((row) => row.id)).toEqual([13]);
});

it("keeps the loaded catalogue when the tag filter changes", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const testPlanCatalogue = vi.fn().mockResolvedValue({
    records: [
      { id: 11, label: "Login", tags: [{ id: 7, label: "smoke" }] },
      { id: 12, label: "Checkout", tags: [{ id: 8, label: "payments" }] },
      {
        id: 13,
        label: "Account",
        tags: [
          { id: 7, label: "smoke" },
          { id: 8, label: "payments" },
        ],
      },
    ],
    creationHref: null,
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      { provide: TagManagement, useValue: { list: async () => [] } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          testPlanCatalogue,
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await vi.waitFor(() => expect(testPlanCatalogue).toHaveBeenCalledTimes(1));
  await harness.fixture.whenStable();
  const plans = harness.routeDebugElement!.componentInstance as Plans;
  plans.selectedTagIds.set([7]);
  harness.detectChanges();
  plans.selectedTagIds.set([7, 8]);
  plans.tagMatch.set("ALL");
  harness.detectChanges();
  expect(testPlanCatalogue).toHaveBeenCalledTimes(1);
});

it("hides deployment reporting when the HATEOAS collection has no create link — query selector result equals", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          deployments: async () => ({ records: [], creationHref: null }),
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/deployments",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(
    harness.routeNativeElement?.querySelector('[aria-label="Add deployment"]'),
  ).toEqual(null);
});

it("hides deployment reporting when the HATEOAS collection has no create link — harness route native element? query selector all\" context-actions equals 1", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: null,
          }),
          deployments: async () => ({ records: [], creationHref: null }),
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/deployments",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(
    harness.routeNativeElement?.querySelectorAll(".context-actions button")
      .length,
  ).toEqual(1);
});

it("offers deployment reporting when the HATEOAS collection advertises its create link — add button !== null equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: "/api/applications",
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: "/api/applications/1/stages",
          }),
          deployments: async () => ({
            records: [],
            creationHref: "/api/applications/1/stages/2/deployments",
          }),
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/deployments",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();

  const addButton = harness.routeNativeElement?.querySelector(
    '[aria-label="Add deployment"]',
  );
  const contextActions = [
    ...(harness.routeNativeElement?.querySelectorAll(
      ".context-actions button",
    ) ?? []),
  ];
  contextActions.map((button) => button.textContent?.trim());
  expect(addButton !== null).toEqual(true);
});

it("offers deployment reporting when the HATEOAS collection advertises its create link — context action labels equals", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: "/api/applications",
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }],
            creationHref: "/api/applications/1/stages",
          }),
          deployments: async () => ({
            records: [],
            creationHref: "/api/applications/1/stages/2/deployments",
          }),
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/deployments",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();

  harness.routeNativeElement?.querySelector('[aria-label="Add deployment"]');
  const contextActions = [
    ...(harness.routeNativeElement?.querySelectorAll(
      ".context-actions button",
    ) ?? []),
  ];
  const contextActionLabels = contextActions.map((button) =>
    button.textContent?.trim(),
  );
  expect(contextActionLabels).toEqual(
    expect.arrayContaining(["Application", "Stage"]),
  );
});

it.each([
  { section: "elements", label: "Add element", method: "elementCatalogue" },
  { section: "plans", label: "Add test plan", method: "testPlanCatalogue" },
  {
    section: "test-data",
    label: "Add test data set",
    method: "testDataCatalogue",
  },
])(
  "hides the $label button when its collection does not offer creation",
  async ({ section, label, method }) => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        availableService,
        {
          provide: DataManagement,
          useValue: {
            applicationCatalogue: async () => ({
              records: [{ id: 1 }],
              creationHref: null,
            }),
            stageCatalogue: async () => ({
              records: [{ id: 2 }],
              creationHref: null,
            }),
            [method]: async () => ({ records: [], creationHref: null }),
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create(
      `/data/applications/1/stages/2/${section}`,
    );
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(
      harness.routeNativeElement?.querySelector(`[aria-label="${label}"]`),
    ).toBeNull();
  },
);

it.each([
  { section: "elements", label: "Add element", method: "elementCatalogue" },
  { section: "plans", label: "Add test plan", method: "testPlanCatalogue" },
  {
    section: "test-data",
    label: "Add test data set",
    method: "testDataCatalogue",
  },
])(
  "shows the $label button when its collection advertises creation",
  async ({ section, label, method }) => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        availableService,
        {
          provide: DataManagement,
          useValue: {
            applicationCatalogue: async () => ({
              records: [{ id: 1 }],
              creationHref: null,
            }),
            stageCatalogue: async () => ({
              records: [{ id: 2 }],
              creationHref: null,
            }),
            [method]: async () => ({
              records: [],
              creationHref: `/api/${section}`,
            }),
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create(
      `/data/applications/1/stages/2/${section}`,
    );
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(
      harness.routeNativeElement?.querySelector(`[aria-label="${label}"]`),
    ).not.toBeNull();
  },
);

it("retains plan selection while filtering and clears it when the stage changes — selected immediately equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }, { id: 3 }],
            creationHref: null,
          }),
          testPlanCatalogue: async (
            _applicationId: number,
            stageId: number,
          ) => ({
            records:
              stageId === 2
                ? [
                    { id: 11, label: "Login" },
                    { id: 12, label: "Checkout" },
                  ]
                : [{ id: 21, label: "Search" }],
            creationHref: null,
          }),
        },
      },
    ],
  });

  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();
  const firstPlanSelection =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      '.datagrid-compact clr-dg-row input[type="checkbox"]',
    );
  firstPlanSelection?.click();
  harness.detectChanges();
  const selectedImmediately = firstPlanSelection?.checked;

  const search = harness.routeNativeElement?.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  search!.value = "Checkout";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();

  await harness.navigateByUrl("/data/applications/1/stages/3/plans");
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(selectedImmediately).toEqual(true);
});

it("retains plan selection while filtering and clears it when the stage changes — some result equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }, { id: 3 }],
            creationHref: null,
          }),
          testPlanCatalogue: async (
            _applicationId: number,
            stageId: number,
          ) => ({
            records:
              stageId === 2
                ? [
                    { id: 11, label: "Login" },
                    { id: 12, label: "Checkout" },
                  ]
                : [{ id: 21, label: "Search" }],
            creationHref: null,
          }),
        },
      },
    ],
  });

  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();
  const firstPlanSelection =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      '.datagrid-compact clr-dg-row input[type="checkbox"]',
    );
  firstPlanSelection?.click();
  harness.detectChanges();
  const actionLabels = [
    ...(harness.routeNativeElement?.querySelectorAll("button") ?? []),
  ].map((button) => button.textContent?.trim());

  const search = harness.routeNativeElement?.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  search!.value = "Checkout";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();

  await harness.navigateByUrl("/data/applications/1/stages/3/plans");
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(
    actionLabels.some((label) => label?.includes("Run selected (1)")),
  ).toEqual(true);
});

it("retains plan selection while filtering and clears it when the stage changes — selection survives filtering equals true", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }, { id: 3 }],
            creationHref: null,
          }),
          testPlanCatalogue: async (
            _applicationId: number,
            stageId: number,
          ) => ({
            records:
              stageId === 2
                ? [
                    { id: 11, label: "Login" },
                    { id: 12, label: "Checkout" },
                  ]
                : [{ id: 21, label: "Search" }],
            creationHref: null,
          }),
        },
      },
    ],
  });

  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();
  const firstPlanSelection =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      '.datagrid-compact clr-dg-row input[type="checkbox"]',
    );
  firstPlanSelection?.click();
  harness.detectChanges();

  const search = harness.routeNativeElement?.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  search!.value = "Checkout";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();
  const selectionSurvivesFiltering =
    harness.routeNativeElement?.textContent?.includes("Run selected (1)") ??
    false;

  await harness.navigateByUrl("/data/applications/1/stages/3/plans");
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(selectionSurvivesFiltering).toEqual(true);
});

it("retains plan selection while filtering and clears it when the stage changes — harness route native element? text content? includes\"run selected equals false", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      availableService,
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({
            records: [{ id: 1 }],
            creationHref: null,
          }),
          stageCatalogue: async () => ({
            records: [{ id: 2 }, { id: 3 }],
            creationHref: null,
          }),
          testPlanCatalogue: async (
            _applicationId: number,
            stageId: number,
          ) => ({
            records:
              stageId === 2
                ? [
                    { id: 11, label: "Login" },
                    { id: 12, label: "Checkout" },
                  ]
                : [{ id: 21, label: "Search" }],
            creationHref: null,
          }),
        },
      },
    ],
  });

  const harness = await RouterTestingHarness.create(
    "/data/applications/1/stages/2/plans",
  );
  await harness.fixture.whenStable();
  harness.detectChanges();
  const firstPlanSelection =
    harness.routeNativeElement?.querySelector<HTMLInputElement>(
      '.datagrid-compact clr-dg-row input[type="checkbox"]',
    );
  firstPlanSelection?.click();
  harness.detectChanges();

  const search = harness.routeNativeElement?.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  search!.value = "Checkout";
  search!.dispatchEvent(new Event("input"));
  harness.detectChanges();

  await harness.navigateByUrl("/data/applications/1/stages/3/plans");
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(
    harness.routeNativeElement?.textContent?.includes("Run selected") ?? false,
  ).toEqual(false);
});

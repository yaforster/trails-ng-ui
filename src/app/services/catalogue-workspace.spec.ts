import { TestBed } from "@angular/core/testing";
import { expect, it, vi } from "vitest";
import { DataManagement } from "./data-management";
import { CatalogueWorkspace } from "./catalogue-workspace";
import { WorkspaceContext } from "./workspace-context";

it("loads the complete plan catalogue without forwarding a tag filter to the backend — map result equals 2 entries", async () => {
  const testPlanCatalogue = vi.fn().mockResolvedValue({
    records: [
      { id: 11, label: "Tagged plan", tags: [{ id: 7, label: "smoke" }] },
      { id: 12, label: "Untagged plan", tags: [] },
    ],
    creationHref: null,
  });
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: vi
            .fn()
            .mockResolvedValue({ records: [{ id: 1 }], creationHref: null }),
          stageCatalogue: vi
            .fn()
            .mockResolvedValue({ records: [{ id: 2 }], creationHref: null }),
          testPlanCatalogue,
        },
      },
    ],
  });
  TestBed.inject(WorkspaceContext).select(1, 2);
  const catalogue = TestBed.inject(CatalogueWorkspace);
  catalogue.selectView("plans", false);
  TestBed.flushEffects();
  await vi.waitFor(() =>
    expect(catalogue.rows().map((row) => row.id)).toEqual([12, 11]),
  );
});

it("loads the complete plan catalogue without forwarding a tag filter to the backend — test plan catalogue receives once 1", async () => {
  const testPlanCatalogue = vi.fn().mockResolvedValue({
    records: [
      { id: 11, label: "Tagged plan", tags: [{ id: 7, label: "smoke" }] },
      { id: 12, label: "Untagged plan", tags: [] },
    ],
    creationHref: null,
  });
  TestBed.configureTestingModule({
    providers: [
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: vi
            .fn()
            .mockResolvedValue({ records: [{ id: 1 }], creationHref: null }),
          stageCatalogue: vi
            .fn()
            .mockResolvedValue({ records: [{ id: 2 }], creationHref: null }),
          testPlanCatalogue,
        },
      },
    ],
  });
  TestBed.inject(WorkspaceContext).select(1, 2);
  const catalogue = TestBed.inject(CatalogueWorkspace);
  catalogue.selectView("plans", false);
  TestBed.flushEffects();
  await vi.waitFor(() =>
    expect(testPlanCatalogue).toHaveBeenCalledExactlyOnceWith(1, 2),
  );
});

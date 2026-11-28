import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, it, vi } from 'vitest';
import { DataManagement } from '../../services/data-management';
import { routes } from '../../app.routes';

it('shows the latest application when stage requests finish out of order', async () => {
  let finishFirst!: (rows: { id: number; label: string }[]) => void;
  const firstStages = new Promise<{ id: number; label: string }[]>(resolve => { finishFirst = resolve; });
  const stages = vi.fn((id: number) => id === 1
    ? firstStages
    : Promise.resolve([{ id: 20, label: 'Second stage' }]));
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes),
    { provide: DataManagement, useValue: { applications: async () => [{ id: 1 }, { id: 2 }], stages } },
  ] });
  const harness = await RouterTestingHarness.create('/data/applications/1');
  await vi.waitFor(() => expect(stages).toHaveBeenCalledWith(1));
  await harness.navigateByUrl('/data/applications/2');
  await vi.waitFor(() => expect(stages).toHaveBeenCalledWith(2));
  finishFirst([{ id: 10, label: 'First stage' }]);
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(harness.routeNativeElement?.textContent).toContain('Second stage');
  expect(harness.routeNativeElement?.textContent).not.toContain('First stage');
});

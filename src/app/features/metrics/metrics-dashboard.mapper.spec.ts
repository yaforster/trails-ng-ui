import { expect, it } from 'vitest';
import { assembleMetrics } from './metrics-dashboard.mapper';

it('shows daily outcomes and counts, giving failure precedence when outcomes tie — day? count is 3', () => {
  const timestamp = new Date().toISOString();
  const date = timestamp.slice(0, 10);
  const data = assembleMetrics(
    { applicationId: 1, stageId: 2, testPlanId: 3 },
    null,
    [
      {
        items: [
          { id: 1, timestamp, indicator: 'SUCCESS' },
          { id: 2, timestamp, indicator: 'FAILURE' },
          { id: 3, timestamp, indicator: 'PARTIAL_SUCCESS' },
        ],
      },
    ],
    [],
    false,
  );
  const day = data.activity.find((item) => item.date === date);
  expect(day?.count).toBe(3);
});

it('shows daily outcomes and counts, giving failure precedence when outcomes tie — day? indicator is FAILURE', () => {
  const timestamp = new Date().toISOString();
  const date = timestamp.slice(0, 10);
  const data = assembleMetrics(
    { applicationId: 1, stageId: 2, testPlanId: 3 },
    null,
    [
      {
        items: [
          { id: 1, timestamp, indicator: 'SUCCESS' },
          { id: 2, timestamp, indicator: 'FAILURE' },
          { id: 3, timestamp, indicator: 'PARTIAL_SUCCESS' },
        ],
      },
    ],
    [],
    false,
  );
  const day = data.activity.find((item) => item.date === date);
  expect(day?.indicator).toBe('FAILURE');
});

it('shows daily outcomes and counts, giving failure precedence when outcomes tie — day? label equals', () => {
  const timestamp = new Date().toISOString();
  const date = timestamp.slice(0, 10);
  const data = assembleMetrics(
    { applicationId: 1, stageId: 2, testPlanId: 3 },
    null,
    [
      {
        items: [
          { id: 1, timestamp, indicator: 'SUCCESS' },
          { id: 2, timestamp, indicator: 'FAILURE' },
          { id: 3, timestamp, indicator: 'PARTIAL_SUCCESS' },
        ],
      },
    ],
    [],
    false,
  );
  const day = data.activity.find((item) => item.date === date);
  expect(day?.label).toEqual(expect.stringContaining('1 successful, 1 partial, 1 failed'));
});

it('uses the dominant partial outcome for the day', () => {
  const timestamp = new Date().toISOString();
  const data = assembleMetrics(
    { applicationId: 1, stageId: 2, testPlanId: 3 },
    null,
    [
      {
        items: [
          { id: 1, timestamp, indicator: 'PARTIAL_SUCCESS' },
          { id: 2, timestamp, indicator: 'PARTIAL_SUCCESS' },
          { id: 3, timestamp, indicator: 'FAILURE' },
        ],
      },
    ],
    [],
    false,
  );
  expect(data.activity.find((day) => day.date === timestamp.slice(0, 10))?.indicator).toBe(
    'PARTIAL_SUCCESS',
  );
});

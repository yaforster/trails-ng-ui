import type { ElementValueCheckSource, ViewportMove, ViewportMoveDirection, ViewportMoveUnit } from '../../generated/hateoas/types.gen';
import { elementValueSources, viewportDirections, viewportMovements, viewportUnits } from './test-plan-modeller-graph.models';

export function getNumberProperty(source: unknown, ...keys: string[]): number | null {
  if (typeof source !== 'object' || source === null) {
    return null;
  }

  const record = source as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string') {
      const parsed = Number(value);

      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

export function getRawProperty(source: unknown, key: string): unknown {
  if (typeof source !== 'object' || source === null) {
    return undefined;
  }

  return (source as Record<string, unknown>)[key];
}

export function getBooleanProperty(source: unknown, ...keys: string[]): boolean | null {
  if (typeof source !== 'object' || source === null) {
    return null;
  }

  const record = source as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'boolean') {
      return value;
    }
  }

  return null;
}

export function getElementValueSource(source: unknown): ElementValueCheckSource | null {
  const value = getStringProperty(source, 'valueSource');
  return elementValueSources.includes(value as ElementValueCheckSource)
    ? (value as ElementValueCheckSource)
    : null;
}

export function getViewportMove(source: unknown): ViewportMove | null {
  const value = getStringProperty(source, 'movement');
  return viewportMovements.includes(value as ViewportMove) ? (value as ViewportMove) : null;
}

export function getViewportMoveDirection(source: unknown): ViewportMoveDirection | null {
  const value = getStringProperty(source, 'direction');
  return viewportDirections.includes(value as ViewportMoveDirection)
    ? (value as ViewportMoveDirection)
    : null;
}

export function getViewportMoveUnit(source: unknown): ViewportMoveUnit | null {
  const value = getStringProperty(source, 'unit');
  return viewportUnits.includes(value as ViewportMoveUnit) ? (value as ViewportMoveUnit) : null;
}

export function getStringProperty(source: unknown, ...keys: string[]): string | null {
  if (typeof source !== 'object' || source === null) {
    return null;
  }

  const record = source as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'string') {
      return value;
    }
  }

  return null;
}

export function getObjectProperty<TValue extends object>(
  source: unknown,
  ...keys: string[]
): TValue | undefined {
  if (typeof source !== 'object' || source === null) {
    return undefined;
  }

  const record = source as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];

    if (typeof value === 'object' && value !== null) {
      return value as TValue;
    }
  }

  return undefined;
}


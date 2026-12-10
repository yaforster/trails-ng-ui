import type { Capability, ListCapabilitiesData } from '../../generated/hateoas/types.gen';

function isCapability(row: unknown): row is Capability {
  return typeof row === 'object' && row !== null &&
    'name' in row && typeof row.name === 'string' &&
    'value' in row && typeof row.value === 'string' &&
    'description' in row && typeof row.description === 'string';
}
export function capabilitiesAreValid(payload: unknown): payload is Capability[] {
  return Array.isArray(payload) && payload.length > 0 && payload.every(isCapability);
}
export function discoveryRequest(): ListCapabilitiesData {
  return { url:'/api/capabilities' };
}

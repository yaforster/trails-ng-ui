import { CapabilityName, type Capability, type ListCapabilitiesData } from '../../generated/hateoas/types.gen';
import type { Access } from '../domain/workspace';

function isCapability(row: unknown): row is Capability {
  return typeof row === 'object' && row !== null &&
    'name' in row && Object.values(CapabilityName).some(name => name === row.name) &&
    'value' in row && typeof row.value === 'string' &&
    'description' in row && typeof row.description === 'string';
}
export function accessMode(payload: unknown): Access {
  if (!Array.isArray(payload) || !payload.every(isCapability)) return 'blocked';
  const flags = payload.filter(row => row.name === CapabilityName.AUTHENTICATION_REQUIRED);
  if (flags.length !== 1) return 'blocked';
  if (flags[0].value === 'true') return 'protected';
  return flags[0].value === 'false' ? 'unrestricted' : 'blocked';
}
export function discoveryRequest(): ListCapabilitiesData {
  return { url:'/api/capabilities' };
}

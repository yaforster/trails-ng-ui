import type {AnonymousSchema_14} from './AnonymousSchema_14';
import type {AnonymousSchema_15} from './AnonymousSchema_15';
import type {Error} from './Error';
import type {ReservedLink} from './ReservedLink';
export interface TestExecutionFailedEvent {
  executionId: string;
  reservedStatus: AnonymousSchema_14;
  outcome: AnonymousSchema_15;
  message?: string;
  error: Error;
  links?: Map<string, ReservedLink>;
  additionalProperties?: Map<string, any>;
}

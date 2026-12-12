import type * as Wire from '../../generated/hateoas/types.gen';
import {ActionDetailsType, ElementType, LocatorType} from '../../generated/hateoas/types.gen';

// Domain values own their shape and retain unrecognized read fields rather than narrowing
// server variants to the generator's currently known enum literals.
export type Domain<T> = T extends Blob | File ? Blob :
  T extends readonly (infer Item)[] ? Domain<Item>[] :
  T extends object ? { [Key in keyof T]: Domain<T[Key]> } & Record<string, unknown> : T;

export type ReadDomain<T> = T extends string ? string :
  T extends Blob | File ? Blob :
  T extends readonly (infer Item)[] ? ReadDomain<Item>[] :
  T extends object ? { [Key in keyof T]: ReadDomain<T[Key]> } & Record<string,unknown> : T;

export type ApplicationDraft = Domain<Wire.ApplicationDefinition>;
export type StageDraft = Domain<Wire.StageDefinition>;
export type ElementDraft = Domain<Wire.ElementDefinition>;
export type TestDataDraft = Domain<Wire.TestDataSetDefinition>;
export type DeploymentDraft = Domain<Wire.DeploymentDefinition>;
export type PlanDraft = Domain<Wire.TestPlanDefinition>;
export type RunDraft = Domain<Wire.TestPlanRunDefinition>;
export type ProfileDraft = Domain<Wire.UserProfileUpdate>;

/** A defensive copy ensures caller mutations never alter retained server data. */
export function fromWire<T>(value: T): Domain<T> {
  return structuredClone(value) as Domain<T>;
}

export function readFromWire<T>(value: T): ReadDomain<T> {
  return structuredClone(value) as ReadDomain<T>;
}
export function toWire<T>(value: Domain<T>): T {
  return structuredClone(value) as T;
}

export function writableBody(operation: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new UnsafePlanWrite();
  switch (operation) {
    case 'updateProfile': {
      const profile = value as ProfileDraft;
      return {firstName:profile.firstName,lastName:profile.lastName,
        email:profile.email,phoneNumber:profile.phoneNumber} satisfies Wire.UserProfileUpdate;
    }
    case 'createNewTestData':
    case 'updateTestData': {
      const data = value as TestDataDraft;
      return {label:data.label,values:data.values.map(entry => ({
        key:entry.key,value:entry.value,
      }))} satisfies Wire.TestDataSetDefinition;
    }
    case 'createNewApplication': {
      const application = value as ApplicationDraft;
      return {label:application.label} satisfies Wire.ApplicationDefinition;
    }
    case 'createNewStage': {
      const stage = value as StageDraft;
      return {label:stage.label,url:stage.url} satisfies Wire.StageDefinition;
    }
    case 'reportDeployment': {
      const deployment = value as DeploymentDraft;
      return {version:deployment.version,deployedAt:deployment.deployedAt} satisfies Wire.DeploymentDefinition;
    }
    case 'createNewElement':
    case 'updateElement': {
      const element = value as ElementDraft;
      if (element.type && !Object.values(ElementType).includes(element.type) ||
          element.locatorType && !Object.values(LocatorType).includes(element.locatorType))
        throw new UnsafePlanWrite();
      return {type:element.type,label:element.label,locatorString:element.locatorString,
        locatorType:element.locatorType} satisfies Wire.ElementDefinition;
    }
    case 'createNewTestPlan':
      return writablePlan(value as PlanDraft);
    case 'runTest': {
      const run = value as RunDraft;
      return {testPlanIDs:run.testPlanIDs?.slice(),browsersToTest:run.browsersToTest?.slice(),
        completionNotification:run.completionNotification ?
          {emailEnabled:run.completionNotification.emailEnabled,
            recipientEmails:run.completionNotification.recipientEmails?.slice()} :
          run.completionNotification} satisfies Wire.TestPlanRunDefinition;
    }
    default:
      throw new UnsafePlanWrite();
  }
}

export class UnsafePlanWrite extends Error {
  constructor() { super('This plan cannot safely be saved.'); }
}

// Every supported action variant is mapped only through its declared write fields.
// The schema inventory check compares these lists against the authoritative SDK.
export const actionWriteFields: Record<Wire.ActionDetailsType, readonly string[]> = {
  CHECK_EXISTENCE:['detailsType','elementID'],
  CLICK:['detailsType','elementID'],
  TYPING:['detailsType','elementID','clearBeforeTyping','delayAfterClearMillis','valueComputation'],
  SWITCH_WEBSITE:['detailsType','valueComputation'],
  SELECTION:['detailsType','elementID','valueComputation'],
  TEXT_CHECK:['detailsType','elementID','valueComputation'],
  LOCAL_STORAGE_SEARCH:['detailsType','storageKey','valueComputation'],
  SESSION_STORAGE_SEARCH:['detailsType','storageKey','valueComputation'],
  COOKIE_SEARCH:['detailsType','cookieName','valueComputation'],
  EXPLICIT_WAIT:['detailsType','delayMillis'],
  ELEMENT_VALUE_CHECK:['detailsType','elementID','valueSource','valueName','valueComputation'],
  DOWNLOADED_FILE_CHECK:['detailsType','fileName'],
  DOWNLOADED_DOCUMENT_TEXT_CHECK:['detailsType','fileName','expectedText','caseSensitive'],
  VIEWPORT_MOVE:['detailsType','movement','direction','amount','unit','delayAfterMoveMillis'],
  COORDINATE_CLICK:['detailsType','xCoordinate','yCoordinate'],
  RESIZE_VIEWPORT:['detailsType','viewportWidth','viewportHeight'],
};

export const valueWriteFields: Record<Wire.ValueComputationType, readonly string[]> = {
  FIXED:['computation','value'],
  RELATIVE_DATE:['computation','offsetDays','formatPattern'],
  RANDOM:['computation','prefix','charPool','randomStringLength','suffix'],
  TIMESTAMP_NOW:['computation','formatPattern'],
  SYSTEM_VAR:['computation','variableName','defaultValue'],
  TEST_DATA:['computation','testDataId','key'],
};

function mappedVariant(value: unknown, discriminator: string,
                       fields: Record<string, readonly string[]>): Record<string,unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new UnsafePlanWrite();
  const source = value as Record<string,unknown>;
  const kind = source[discriminator];
  if (typeof kind !== 'string' || !Object.hasOwn(fields,kind) ||
      Object.keys(source).some(key => !fields[kind].includes(key)))
    throw new UnsafePlanWrite();
  return Object.fromEntries(fields[kind].filter(key => Object.hasOwn(source,key))
    .map(key => [key,structuredClone(source[key])]));
}

function writableDetails(value: unknown): Wire.ActionDetails {
  const result = mappedVariant(value,'detailsType',actionWriteFields);
  if (Object.hasOwn(result,'valueComputation')) result['valueComputation'] =
    mappedVariant(result['valueComputation'],'computation',valueWriteFields);
  return result as Wire.ActionDetails;
}

export function writablePlan(draft: PlanDraft): Wire.TestPlanDefinition {
  if (!Array.isArray(draft.testSteps) || draft.testSteps.some(action =>
    'actionID' in action || action.delayAfterAction === undefined ||
    !Number.isFinite(action.delayAfterAction) || !action.details ||
    !('detailsType' in action.details) ||
    !Object.values(ActionDetailsType).includes(action.details.detailsType) ||
    action.position && Object.keys(action.position).some(key =>
      key !== 'xCoordinate' && key !== 'yCoordinate')))
    throw new UnsafePlanWrite();
  // The generated write contract explicitly includes general delay; read actions omit it.
  // Reject any persisted/read-only action rather than silently losing its delay on re-save.
  return {
    label: draft.label,
    testSteps: draft.testSteps.map(action => ({
      label: action.label, referenceID: action.referenceID,
      delayAfterAction: action.delayAfterAction, nextActions: action.nextActions?.slice(),
      position: action.position ? {xCoordinate:action.position.xCoordinate,
        yCoordinate:action.position.yCoordinate} : undefined,
      details: writableDetails(action.details),
    })),
    groups: draft.groups?.map(group => ({
      label:group.label,xCoordinate:group.xCoordinate,yCoordinate:group.yCoordinate,
      widthPixels:group.widthPixels,heightPixels:group.heightPixels,
      actionReferenceIds:group.actionReferenceIds?.slice(),
    })),
  };
}

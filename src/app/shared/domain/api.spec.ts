import {expect,it} from 'vitest';
import {fromWire,toWire,writableBody,writablePlan,UnsafePlanWrite} from './api';

it('preserves unknown read variants, optional values, links, and known fields when converting from the wire', () => {
  const wire = {id:7,retired:true,kind:'NEW_SERVER_KIND',label:null,optional:undefined,
    items:[{nextActions:[4],details:{detailsType:'NEW_ACTION',arbitrary:{value:12}}}],
    _links:{self:{href:'https://service.example/item'},newRelation:{href:'/new'}}};
  expect(toWire(fromWire(wire))).toEqual(wire);
});

it('does not mutate the source wire data when a converted nested value changes', () => {
  const wire = { items:[{nextActions:[4]}] };
  const domain = fromWire(wire);
  domain.items[0].nextActions.push(5);
  expect(wire.items[0].nextActions).toEqual([4]);
});

it.each([
  ['updateProfile',{firstName:null,lastName:'Smith',email:'user@example.com',phoneNumber:''},
    {firstName:null,lastName:'Smith',email:'user@example.com',phoneNumber:''}],
  ['createNewTestData',{label:'set',values:[{key:'a',value:'b'}]},
    {label:'set',values:[{key:'a',value:'b'}]}],
  ['updateTestData',{label:'set',values:[{key:'a',value:'b'}]},
    {label:'set',values:[{key:'a',value:'b'}]}],
  ['createNewApplication',{label:'app'},{label:'app'}],
  ['createNewStage',{label:'stage',url:'https://example.test'},{label:'stage',url:'https://example.test'}],
  ['reportDeployment',{version:'1.0',deployedAt:'2026-11-20T00:00:00Z'},
    {version:'1.0',deployedAt:'2026-11-20T00:00:00Z'}],
  ['createNewElement',{type:'BUTTON',label:'Submit',locatorString:'#submit',locatorType:'CSS'},
    {type:'BUTTON',label:'Submit',locatorString:'#submit',locatorType:'CSS'}],
  ['updateElement',{type:'BUTTON',label:'Submit',locatorString:'#submit',locatorType:'CSS'},
    {type:'BUTTON',label:'Submit',locatorString:'#submit',locatorType:'CSS'}],
  ['runTest',{testPlanIDs:[3],browsersToTest:['CHROME'],
    completionNotification:{emailEnabled:true,recipientEmails:['a@example.com']}},
    {testPlanIDs:[3],browsersToTest:['CHROME'],
      completionNotification:{emailEnabled:true,recipientEmails:['a@example.com']}}],
] as const)('%s explicitly maps all writable contract fields in both directions', (operation,input,expected) => {
  const body = writableBody(operation,fromWire(input));
  const wireRoundTrip = toWire(fromWire(body));
  expect({ body, wireRoundTrip }).toEqual({ body: expected, wireRoundTrip: expected });
});

it('does not write an unknown read-only element variant', () => {
  expect(() => writableBody('updateElement',{type:'FUTURE_VARIANT'}))
    .toThrow(UnsafePlanWrite);
});

it('round-trips a new plan with all writable action, group and delay fields', () => {
  const input = {label:'new',testSteps:[{label:'click',referenceID:2,delayAfterAction:200,
    nextActions:[3],position:{xCoordinate:1,yCoordinate:2},
    details:{detailsType:'CLICK',elementID:7}}],
    groups:[{label:'group',xCoordinate:2,yCoordinate:3,widthPixels:10,heightPixels:11,
      actionReferenceIds:[2]}]};
  expect(writablePlan(fromWire(input))).toEqual(input);
});

it('refuses an unknown action variant in a new plan rather than submitting an unverified write', () => {
  const value = {label:'future',testSteps:[{referenceID:1,delayAfterAction:0,
    details:{detailsType:'FUTURE_ACTION'}}]};
  expect(() => writablePlan(value as never)).toThrow(UnsafePlanWrite);
});

it('refuses unknown write fields in a known action rather than silently losing them',()=>{
  expect(()=>writablePlan({label:'new',testSteps:[{referenceID:1,delayAfterAction:0,
    details:{detailsType:'CLICK',elementID:7,unrecognized:'cannot safely resave'},
  }]} as never)).toThrow(UnsafePlanWrite);
});

it('round-trips a declared nested value computation',()=>{
  const draft = {label:'new',testSteps:[{referenceID:1,delayAfterAction:0,
    details:{detailsType:'TYPING',elementID:7,clearBeforeTyping:true,
      delayAfterClearMillis:0,valueComputation:{computation:'TEST_DATA',testDataId:2,key:'secret'}},
  }]};
  expect(writablePlan(draft as never)).toEqual(draft);
});

it('refuses unknown fields in a declared nested value computation',()=>{
  const draft = {label:'new',testSteps:[{referenceID:1,delayAfterAction:0,
    details:{detailsType:'TYPING',elementID:7,clearBeforeTyping:true,
      delayAfterClearMillis:0,valueComputation:{computation:'TEST_DATA',testDataId:2,key:'secret'}}}]};
  const unknown = structuredClone(draft);
  Object.assign(unknown.testSteps[0].details.valueComputation,{unrecognized:'new'});
  expect(()=>writablePlan(unknown as never)).toThrow(UnsafePlanWrite);
});

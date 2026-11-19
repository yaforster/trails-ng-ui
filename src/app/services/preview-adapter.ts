import { Injectable } from '@angular/core';
import type { Plan, PlanGraph, Result, ResultDetailData } from '../shared/domain/workspace';

const scenarios = [
  ['Open form','Type email','Open summary','Check document'],
  ['Open basket','Set quantity','Review total','Confirm order'],
  ['Open account','Edit settings','Save choice','Check profile'],
  ['Open reports','Pick report','Download PDF','Check file'],
  ['Open signup','Enter details','Submit form','Check welcome'],
  ['Open search','Type query','Apply filters','Check matches'],
  ['Open wallet','Choose card','Confirm card','Check receipt'],
  ['Open orders','Select order','Review items','Check status'],
];
const palette = ['Resize viewport','Coordinate click','Explicit wait','Local storage search','Cookie search','Downloaded file check','Document text check','Move viewport','Email input','Summary text'];

@Injectable({providedIn: 'root'})
export class PreviewAdapter {
  readonly plans: readonly Plan[] = ['Test plan 3','Checkout flow','Account settings','Download report','Registration','Search catalogue','Payment methods','Review order','Legacy checkout','Legacy registration']
    .map((name, i) => ({ id: [13,21,22,23,29,30,31,32,6,9][i], name, retired: i >= 8 }));
  readonly results: readonly Result[] = Array.from({length: 26}, (_, i) => ({
    id: 7653-i, plan: this.plans[i%8].name, passed: i%4 !== 1,
    timestamp: new Date(Date.UTC(2026,10,9,10)-i*3600000).toISOString().slice(0,16).replace('T',' '),
  }));
  graph(id: string|null): PlanGraph|undefined {
    const index=this.plans.findIndex(p=>!p.retired && String(p.id)===id);
    if(index<0)return undefined;
    const plan=this.plans[index];
    const nodes=scenarios[index].map((name,i)=>({
      id:plan.id*10+i, name,kind:['CLICK','INPUT','CLICK','CHECK'][i],target:['Button','Form control','Button','Text'][i],
    }));
    return {plan,nodes,palette};
  }
  detail(id: string|null): ResultDetailData|undefined {
    const index=this.results.findIndex(r=>String(r.id)===id);
    if(index<0)return undefined;
    const run=this.results[index];
    const steps=scenarios[index%scenarios.length];
    return {run, browser:['Firefox','Chrome','Edge'][index%3], setId:run.id+100,
      path:{id:run.id+350,artifacts:0,actions:[
        {id:run.id*10,name:steps[0],passed:true,message:'Captured the page after navigation.',
          screenshot:{src:'preview-capture.png',description:'Local demo capture of a portfolio page with a contact button and developer illustration'}},
        {id:run.id*10+1,name:steps[3],passed:run.passed,message:run.passed?'Expected text found.':'Expected text was not found.'},
      ]}};
  }
}

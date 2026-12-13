// node fever.test.mjs — exercise the shipped seller with an isolated save.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const begin=src.indexOf('let batchN='),end=src.indexOf('// is the machine roughly',begin);
assert(begin>0&&end>begin);
const sales=src.slice(begin,end);
function game({price=180000000,superFever=false,outside=false,full=false,tag}={}){
  const S={sold:0,money:0,toolMax:0,feverG:0,pl:{ct1:tag},rateLv:0,out:{mx:1}};
  const store=new Map();
  const context={S,O:outside,TOOLS:[{unlock:32000},{unlock:price}],
    GEMS:Array.from({length:200},(_,i)=>({value:[1,1.45,2.1,3.05][i]??10000})),
    nextToolOpen:()=>!full,tUnKey:i=>'ct'+i,capacity:()=>10,bagDef:()=>({}),
    rateMult:()=>1,colMul:{sale:1},loopMul:()=>1,ctRoll(){},burst(){},feverStart(){},
    gainSum:0,gainT:0,hintEl:{classList:{add(){}}},Math:Object.assign(Object.create(Math),{random:()=>superFever?0:.5}),
    SAVE_KEY:'sandbox',navigator:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
  return runInNewContext(sales+`
    ({sell:(n,t=0)=>sell({t,n}),S,get paid(){return Number(allowance?.paid??0)},
      get limit(){return Number(allowance?.limit??0)},get time(){return fever},
      endBatch,credit:addFeverSale,yield:fevYld,close(){finishAllowance();fever=0},resetLease:()=>localStorage.setItem(SAVE_KEY+'-fever-until','0')})
  `,context);
}
function start(options){
  const g=game(options);
  for(let i=0;i<3;i++)g.sell(10);
  assert.equal(g.time,0);
  assert.equal(g.S.money,45);
  g.sell(10);
  assert.equal(g.time,8);
  assert.equal(g.S.feverG,0);
  assert.equal(g.yield(),options?.superFever?11:2);
  // Fourth 15-yen load already gets floor(15/4), subject to the shared cap.
  assert.equal(g.paid,Math.min(3,g.limit));
  assert.equal(g.S.money,60+g.paid);
  return g;
}
function timed(){
  const g=game();
  g.S.feverG=3.75;
  g.sell(5);
  assert.equal(g.S.money,5.625);
  g.endBatch();
  assert.equal(g.time,8);
  assert.equal(g.paid,0); // no retroactive credit for the earlier sale
  return g;
}
for(const superFever of [false,true]){
  const a=start({superFever}),b=start({superFever});
  a.sell(40);
  for(let i=0;i<4;i++)b.sell(10);
  assert.equal(a.S.money,b.S.money);
  assert.equal(a.paid,18);
  assert.equal(a.paid,b.paid);
  a.sell(1e30);
  assert.equal(a.paid,450000);
  a.sell(1e30);
  assert.equal(a.paid,450000);
}
// Smaller loads change the original batch multiplier, not the fever rule.
const large=timed(),small=timed();
large.sell(10);small.sell(5);small.sell(5);
assert.equal(large.S.money-5.625,15+3);
assert.equal(small.S.money-5.625,5.625+7.5+3);
for(const [n,value] of [[10,.4],[400,.29],[1000,.01],[10000,.032],[103,1.45]]){
  const a=timed(),b=timed();
  a.credit(Number((n*value).toPrecision(15)));
  for(let i=0;i<n;i++)b.credit(value);
  assert.equal(a.paid,b.paid);
}
const mixed=timed(),reverse=timed();
for(const x of [3.9,1.99,6.11])mixed.credit(x);
for(const x of [6.11,1.99,3.9])reverse.credit(x);
assert.equal(mixed.paid,3);
assert.equal(mixed.paid,reverse.paid);
const limited=start({price:185000});
limited.S.toolMax=1;limited.S.pl.ct1=1e28;limited.sell(2000);
assert.equal(limited.paid,462);
limited.close();
const old=limited.S.money;
limited.sell(10);assert.equal(limited.S.money-old,15);
// The first fever can pay for several deliveries, up to 9 yen total.
const first=start({price:3600});
assert.equal(first.limit,9);
first.sell(10);assert.equal(first.paid,7);
first.sell(10);assert.equal(first.paid,9);
first.sell(10);assert.equal(first.S.money,105+9);
assert.equal(start({price:300}).limit,1);
assert.equal(start({price:7.1e29,outside:true}).limit,7.1e29/400);
assert.equal(start({tag:80000}).limit,200);
assert.equal(start({full:true}).limit,80);
const huge=start({price:2.2e30,outside:true});
huge.sell(1e32,199);
assert.equal(huge.paid,huge.limit);assert(Number.isFinite(huge.S.money));
const backToBack=start();backToBack.close();backToBack.S.feverG=3;backToBack.sell(10);
assert.equal(backToBack.limit,0);backToBack.close();backToBack.resetLease();
backToBack.S.feverG=3;backToBack.sell(10);assert.equal(backToBack.limit,450000);
assert.equal(backToBack.paid,3);
console.log('PASS normal/super, trigger, equal gross, splits, caps, timeout, next fever');

// node balance.mjs [path/to/index.html] — solo, unboosted, all tracks Lv5.
// Extract the actual game functions so changes to rock generation, prices, ore,
// specials or sell values are reflected here. No browser, storage or network.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
// node balance.mjs --fever — compare sale caps against the same deliveries.
const pace=process.argv.includes('--fever');
const html=readFileSync(process.argv.slice(2).find(p=>p!=='--fever') || 'index.html','utf8');
function part(from,to){
  const i=html.indexOf(from), j=html.indexOf(to,i);
  assert(i>=0&&j>i,from);
  return html.slice(i,j)+'\n';
}
const core=[
  part('const GEMS=[','const BAGS='),
  part('const MYTH=t','// Collection bonus'),
  part('const GRACE=','const capOf='),
  part('const RATE_MAX=','const speedOf='),
  part('const darkCostM=', 'const cost='),
  part('function FIST()', 'function remapSide('),
  part('const CS=0.5','function setCellO('),
  part('function setCell(q,','function packMountain('),
  part('const ORE=t','const oreGem='),
  part('const OTF=', 'function oTough('),
  pace?[
    part('const BAGS=', 'const handIn='),
    part('let batchN=', '// is the machine roughly'),
    'function advance(dt){'+part('  batchT+=dt;','  // deposit:')+'}'
  ].join('\n'):part('function gemVal(t)', 'function sell(s)')
].join('\n');
const setup=`
  const Math=globalThis.Math;
  const S={outside:O,out:{mx:1,pm:1,ps:1},rateLv:0,money:0,col:[],found:[],loop:1,spdLv:5,spLv:5,yldLv:5};
  const colMul={yld:1,spd:1,sale:1},exM=colMul,pM=()=>colMul,exRaw=()=>1,EX_CAP=3;
  const oHoles=new Map(),winCol=()=>{};
`;
const fixtures=`
  const nextToolOpen=()=>true,capacity=()=>BAGS[S.bagT].c,ctRoll=()=>{},burst=()=>{},feverStart=()=>{};
  const hintEl={classList:{add(){}}},SAVE_KEY="dummy",navigator={},localStorage={getItem:()=>null,setItem(){}};
  let gainSum=0,gainT=0;
`;
// One hour at a fixed tier. Use the real seller and timer, with no purchases,
// storage, aim chains, gem compression or collection bonuses. Travel, contact
// rate and pickup order are estimates. Auto pickup has no travel/flight delay.
function study(cps,rocks,price,bag){
  const rand=seeded(731);
  Math.random=seeded(133);
  S.bagT=bag;S.bagLv=0;S.money=S.sold=S.feverG=0;
  const direct=bagDef().direct,cap=batchRef(),windows=[];
  let gross=0,volume=0,fullSales=0,loads=0,fill=0,wait=0,progress=0,load={},dump=false;
  function deliver(t,n){
    const active=fever>0;
    sell({t,n});
    const cash=gemVal(t)*n*batchBonus; // all other sale multipliers are 1
    gross+=cash;
    if(!active){
      volume+=cash;
      if(!batchN){fullSales+=volume;loads++;volume=0;}
    }
    if(fever>0){
      if(windows.at(-1)?.id!==allowance)windows.push({id:allowance,super:superF,value:0});
      windows.at(-1).value+=cash;
    }
  }
  // Cloth bag: one packet per 80 ms. Pump: one per species in the same
  // frame. Outside: up to three piles per species per strike, as in oGain.
  function unload(){
    const types=Object.keys(load).map(Number);
    if(direct||bagDef().dump){
      for(const t of types){
        const m=direct?Math.min(3,load[t]):1;
        for(let j=0;j<m;j++)deliver(t,Math.floor(load[t]/m)+(j<load[t]%m?1:0));
      }
      fill=0;load={};
    }else{
      const t=types.at(-1),n=Math.min(load[t],Math.ceil(cap/10));
      deliver(t,n);load[t]-=n;fill-=n;
      if(!load[t])delete load[t];
    }
    if(!direct){dump=fill>0;wait=dump ? .08 : 2;}
  }
  const dt=1/60,hz=toolHz(),yield0=toolYld();
  let debt=0;
  for(let frame=0;frame<3600*60;frame++){
    advance(dt);
    if((wait-=dt)>0)continue;
    if(dump){unload();continue;}
    progress+=dt*hz*(fever>0?(superF?11:1.5):1);
    if(progress<1)continue;
    const hits=Math.floor(progress);progress-=hits;
    debt+=hits*cps/hz;
    while(debt>=1){
      debt--;
      const t=Math.max(0,rocks[Math.floor(rand()*rocks.length)][1]);
      const n=Math.min(direct?Infinity:cap-fill,Math.round(ORE(t)*yield0*fevYld()));
      load[t]=(load[t]||0)+n;fill+=n;
      if(!direct&&fill>=cap){dump=true;wait=2;debt=progress=0;break;}
    }
    if(direct&&fill>0)unload();
  }
  const sum=fn=>windows.reduce((s,w)=>s+fn(w),0);
  const normal=sum(w=>Number(!w.super)),rare=windows.length-normal;
  const show=n=>Number(n.toPrecision(5));
  console.log(TOOLS[S.tool].name,bagDef().name,'次の価格',price,'岩/秒',show(cps),
    '満載相当平均',show(fullSales/loads),'通常/超',normal,rare,'加算前売上',show(gross));
  console.log('方式 通常平均 超平均 全発動平均 加算/時 加算前売上比(%) 上限到達数');
  function report(name,paid,limit){
    const total=sum(paid);
    console.log(name,show(sum(w=>w.super?0:paid(w))/normal),show(sum(w=>w.super?paid(w):0)/rare),
      show(total/windows.length),show(total),show(total/gross*100),limit?sum(w=>Number(paid(w)>=limit)):'-');
  }
  report('旧倍率',w=>w.value*(w.super?2:.5));
  for(const divisor of [20000,1000,400,200]){
    const limit=Math.max(1,Math.floor(price/divisor));
    report(100/divisor+'%',w=>Math.min(limit,Math.floor(w.value/4)),limit);
  }
  report('実装',w=>w.id.paid,feverLimit());
  assert(Math.abs(gross+sum(w=>w.id.paid)-S.money)<gross*1e-9);
  S.money=0;S.pl={};finishAllowance();fever=batchN=0;batchT=9;
}
function simulate(){
  if(O){TOOLS.splice(0,TOOLS.length,...OTOOLS);outInit();}
  // Sample actual layers by volume. A grade belongs to the first tool
  // that can dig it at full power. Carry the highest regular sale forward.
  assert.equal(TOOLS.length,O?30:20);
  const layers=TOOLS.map(()=>[]);
  if(O){
    const rnd=seeded(71);
    for(let gc=0;gc<H0.length;gc++)
      for(let l=Math.floor(rnd()*12);l<H0[gc];l+=12){
        cellO(gc,l);
        if(!UNDIG(cT))layers[TOOLS.findIndex(t=>t.tier+GRACE>=cGr)].push([cGr,cT]);
      }
  }else{
    TOOLS.forEach((t,i)=>{
      colH.fill(0);
      const g=Math.round(STAGE_GEN[i]),rnd=seeded(g);
      for(let c=0;c<NC;c++){
        fillColumn(c,g,rnd,false);
        for(let l=0;l<colH[c];l++)layers[i].push([grade[idx(c,l)],ctype[idx(c,l)]]);
      }
    });
  }
  // Effective contacts per stroke for typical partial cave hits, estimated.
  // Includes overlap/air. Spin is already counted by toolHz.
  const contacts=[1,1,4,10,17,6,12,1,1,10,9,4,60,70,85,130,32,24,45,4];
  if(htmlRapid)contacts[8]=4;
  const rows=[];
  for(let i=0;i<TOOLS.length-1;i++){
    S.tool=S.toolMax=i;
    const t=TOOLS[i], next=TOOLS[i+1], rock=layers[i].length?layers[i]:layers[i-1];   // 連鎖発破 shares ロケラン's rock (same tier)
    const hits=O?spVal()*(ONM[t.sp]||1)/(i<10?1:i<20?OTF[i-10]:OTF3[Math.min(7,i-20)]):contacts[i];
    const crit=t.sp==='crit'?spVal():0;
    const dmg=t.dmg*({skim:0.7,sonic:0.5,vacuum:0.5,freeze:0.3*spVal(),rapid:2}[t.sp]||1);
    let blows=0, cash=0;
    for(const [g,k] of rock){
      if(k>0&&k<80)S.out.mx=Math.max(k,S.out.mx);
      const hp=cellHp(k,g)/(dmg*powerVs(g));
      blows+=Math.ceil(hp)*(1-crit)+Math.ceil(hp/8)*crit;
      cash+=Math.round(ORE(k)*toolYld())*gemVal(Math.max(0,k))*(1+2*crit);
    }
    const cps=hits*toolHz()*rock.length/blows, income=cps*cash/rock.length*60;
    assert(Number.isFinite(income)&&income>0&&next.unlock>t.unlock);
    const price=unlockP(i+1);
    assert(Math.abs(price/purchaseBase(i+1)-1)<0.0005);
    // At throughput drops, keeping the previous price would also extend slow stages.
    const stepDown=O?[11,21]:[8];
    assert.equal(price<purchaseBase(i),stepDown.includes(i+1));
    assert(price>=next.unlock);
    S.pl[tUnKey(i+1)]=next.unlock;
    assert.equal(unlockP(i+1),next.unlock);
    S.pl[tUnKey(i+1)]=price;
    // Only sale changes, so a 9x windfall earns exactly 9x for these samples.
    colMul.sale=9;
    assert.equal(unlockP(i+1),price); // tag is fixed
    S.pl={};
    const boosted=unlockP(i+1);
    const base=purchaseBase(i+1);
    assert.equal(boosted,Math.max(base,Math.round(Number((base*(indexed?3:1)).toPrecision(4)))));
    S.money=price*300;
    assert.equal(unlockP(i+1),boosted);
    S.pl={};
    assert(unlockP(i+1)>boosted);
    colMul.sale=1;S.money=0;S.pl={};
    let tracks=0;
    for(let j=0;j<(t.sp?3:2);j++)for(let lv=0;lv<5;lv++)tracks+=toolCost(j,lv);
    assert(tracks>0&&Number.isFinite(tracks));
    if(pace){
      if(!O&&i===0)study(cps,rock,price,0);
      if(!O&&i===7)study(cps,rock,price,3);
      if(O&&i===25)study(cps,rock,price,5);
    }
    rows.push([O?'山':'洞',i+1,next.name,cps.toFixed(1),income.toPrecision(3),
      price.toPrecision(4), (price/income).toPrecision(3),
      t.unlock?(price/purchaseBase(i)).toPrecision(3):'-',rock.length,(boosted/(9*income)).toPrecision(3),(tracks/price).toPrecision(3)]);
  }
  return rows;
}
if(!pace)console.log('場所 現道具# 次の道具 岩/秒 円/分 価格 必要分 価格比 標本数 売値9倍時の分 Lv5費用比');
for(const O of [false,true]){
  const rows=runInNewContext(setup+core+(pace?fixtures+study.toString():'')+'\n('+simulate.toString()+')()',{O,pace,console,assert,indexed:html.includes('function incomeIndex('),htmlRapid:html.includes("lastRapid")});
  if(!pace)rows.forEach(r=>console.log(r.join(' ')));
}

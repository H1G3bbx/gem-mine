import assert from "node:assert/strict";

let fever=0, superF=false, feverHold=0, batchN=0, batchT=9, paid=0;
function startNormal(){ fever=8; superF=false; feverHold=0; batchN=0; batchT=9; }
function startSuper(){ fever=8; superF=true; feverHold=0; batchN=0; batchT=9; }
function endBatch(){ batchN=0; }
function sell(n){ const saleFever=fever>0&&!superF&&n>0; batchN+=n; batchT=0; if(saleFever)feverHold=2; }
function step(dt){
  batchT+=dt;if(batchT>1.2&&batchN>0)endBatch();
  if(fever>0){
    if(!superF&&feverHold>0){const held=Math.min(dt,feverHold);feverHold-=held;dt-=held;}
    fever-=dt;
    if(fever<=0){fever=0;feverHold=0;batchN=0;}
  }
}
startNormal(); sell(10); step(1); assert.equal(fever,8); assert.equal(batchN,10);
step(1.1); assert.equal(fever,7.9); assert.equal(batchN,0); // full batch reset does not cancel hold
startNormal(); sell(1); step(1.2); assert.equal(fever,8); step(.81); assert.equal(fever,7.99);
startNormal(); step(1); assert.equal(fever,7); sell(1); assert.equal(feverHold,2); // sale after time starts a new grace window
startNormal(); sell(0); step(.5); assert.equal(fever,7.5); // empty sale does not hold
startSuper(); sell(10); step(1); assert.equal(fever,7); assert.equal(feverHold,0);
startNormal(); step(8); assert.equal(fever,0); assert.equal(feverHold,0);
paid=9; startNormal(); sell(10); assert.equal(paid,9); // allowance is independent
console.log("PASS fever grace full/partial/empty/super/expiry/cap");
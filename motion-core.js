/* Original motion laboratory — candidate, not approved. No external runtime. */
(function(global){
'use strict';
const TAU=Math.PI*2, STEP=1/120;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t, smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}, damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((q,x,i)=>q+x*b[i],0), len=a=>Math.hypot(...a), unit=a=>mul(a,1/Math.max(1e-9,len(a))), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
const forward=a=>[Math.sin(a),0,Math.cos(a)], right=a=>[Math.cos(a),0,-Math.sin(a)], angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const copy=p=>p.slice();
const CONFIG={
 hero:{scale:1,speed:2.0,step:.25,wind:.42,strike:.23,follow:.22,recover:.45,travel:.46,turn:8.0},
 boss:{scale:1.48,speed:1.65,step:.32,wind:.70,strike:.21,follow:.43,recover:.62,travel:.39,turn:5.3}
};
const IDLE={twist:0,lean:0,drop:0,reach:0,bladeYaw:1.0,bladePitch:.52,guard:0};
function twoBone(a,b,l1,l2,bend){
 let d=sub(b,a), L=len(d), e=unit(d), dist=clamp(L,Math.abs(l1-l2)+1e-5,l1+l2-1e-5);
 let bn=sub(bend,mul(e,dot(bend,e)));if(len(bn)<1e-6)bn=cross(e,[0,0,1]);if(len(bn)<1e-6)bn=cross(e,[0,1,0]);bn=unit(bn);
 let along=(l1*l1-l2*l2+dist*dist)/(2*dist), h=Math.sqrt(Math.max(0,l1*l1-along*along));
 return {joint:add(a,add(mul(e,along),mul(bn,h))),end:add(a,mul(e,dist)),error:Math.abs(L-dist)};
}
function segmentDistance(p,a,b){let ab=sub(b,a);let u=clamp(dot(sub(p,a),ab)/Math.max(dot(ab,ab),1e-8),0,1);return len(sub(p,add(a,mul(ab,u))))}
// Distance from point to swept blade triangle (plane interior or edges).
function triangleDistance(p,a,b,c){let ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac),nn=dot(n,n);if(nn<1e-12)return Math.min(segmentDistance(p,a,b),segmentDistance(p,b,c),segmentDistance(p,c,a));let dist=dot(sub(p,a),n)/nn,q=sub(p,mul(n,dist)),aq=sub(q,a),d00=dot(ab,ab),d01=dot(ab,ac),d11=dot(ac,ac),d20=dot(aq,ab),d21=dot(aq,ac),den=d00*d11-d01*d01,v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;if(v>=0&&w>=0&&v+w<=1)return Math.abs(dist)*Math.sqrt(nn);return Math.min(segmentDistance(p,a,b),segmentDistance(p,b,c),segmentDistance(p,c,a))}
function create(kind='hero',x=0,z=0,yaw=0){
 const c=CONFIG[kind],s=c.scale,root=[x,0,z];const actor={kind,c,root,yaw,vel:[0,0,0],cam:[x,0,z],phase:0,blend:0,footIndex:0,feet:[],attack:null,buffer:0,hitstop:0,hits:0,time:0,anim:{...IDLE},cape:0,capeV:0,weight:0,prevSword:null,prevHilt:null,hitThisAttack:false,target:null,lastEvents:[],pose:null};
 for(const side of [-1,1]){let p=add(root,add(mul(right(yaw),side*.19*s),mul(forward(yaw),side*.08*s)));actor.feet.push({side,p,from:copy(p),to:copy(p),u:1,swing:false,duration:c.step,contact:copy(p),yaw,fromYaw:yaw,toYaw:yaw});}
 actor.pose=pose(actor);actor.prevSword=actor.pose.sword.tip.slice();actor.prevHilt=actor.pose.sword.hilt.slice();return actor;
}
function startStep(a,i,destination,duration){const f=a.feet[i];f.from=copy(f.p);f.fromYaw=f.yaw;f.toYaw=f.yaw+angle(f.yaw,a.yaw);f.to=copy(destination);f.to[1]=0;f.u=0;f.swing=true;f.duration=duration;}
function footTarget(a,f,lead=0){const s=a.c.scale;return add(a.root,add(mul(right(a.yaw),f.side*.19*s),add(mul(forward(a.yaw),f.side*.07*s),mul(a.vel,lead))))}
function startAttack(a){
 const c=a.c;let from={...a.anim};a.attack={t:0,root:copy(a.root),yaw:a.yaw,from,serial:(a.serial||0)+1};a.serial=a.attack.serial;a.hitThisAttack=false;a.buffer=0;a.lastEvents.push('attack-start');
 // Plant rear leg, step the lead leg before the blade's active arc.
 const airborne=a.feet.findIndex(f=>f.swing);const i=airborne>=0?airborne:0,s=c.scale;let f=a.feet[i],goal=add(a.root,add(mul(forward(a.yaw),c.travel+.16*s),mul(right(a.yaw),f.side*.21*s)));startStep(a,i,goal,Math.min(c.wind*.85,.34));a.footIndex=1-i;
}
function attackPose(a){
 if(!a.attack)return {...IDLE};
 const c=a.c,q=a.attack.t,w=c.wind,k=c.strike,f=c.follow,r=c.recover;
 const wind={twist:.80,lean:-.20,drop:.15,reach:-.20,bladeYaw:1.35,bladePitch:.88,guard:.50};
 const hit={twist:-.88,lean:.38,drop:.10,reach:.30,bladeYaw:a.kind==='boss'?.30:.52,bladePitch:a.kind==='boss'?-.70:-.42,guard:.85};
 const end={twist:-1.05,lean:.38,drop:.20,reach:.16,bladeYaw:a.kind==='boss'?.25:.40,bladePitch:a.kind==='boss'?-.72:-.58,guard:.66};
 // Overlapping key channels: the torso leads the weapon; the blade continues
 // through the impact boundary without an artificial pause.
 const keys=[a.attack.from,wind,hit,end,IDLE],times=[0,w,w+k,w+k+f,w+k+f+r];
 const curves={twist:-.035,lean:-.025,drop:-.015,reach:-.020,bladeYaw:.025,bladePitch:.025,guard:-.012};
 function sample(key,time){time=clamp(time,0,times[4]);let i=0;while(i<3&&time>times[i+1])i++;
 // Quick, continuous acknowledgement of attack, preserving total windup duration.
 const span=times[i+1]-times[i],u0=clamp((time-times[i])/span,0,1),u=i===0?u0+.14*(1-Math.exp(-8*u0))*(1-u0)**2:u0,v0=keys[i][key],v1=keys[i+1][key];
 function tangent(j){if(j===0||j===4)return 0;let d0=(keys[j][key]-keys[j-1][key])/(times[j]-times[j-1]),d1=(keys[j+1][key]-keys[j][key])/(times[j+1]-times[j]);if(d0*d1<=0)return 0;return 2*d0*d1/(d0+d1);}
 const m0=tangent(i)*span,m1=tangent(i+1)*span,t2=u*u,t3=t2*u;return (2*t3-3*t2+1)*v0+(t3-2*t2+u)*m0+(-2*t3+3*t2)*v1+(t3-t2)*m1;}
 // Lead/lag vanishes at both ends so command buffering cannot jump a pose.
 const envelope=Math.sin(Math.PI*clamp(q/times[4],0,1));
 return Object.fromEntries(Object.keys(IDLE).map(key=>[key,sample(key,q-curves[key]*envelope)]));
}
function phase(a){if(!a.attack)return'idle';const q=a.attack.t,c=a.c;return q<c.wind?'windup':q<c.wind+c.strike?'strike':q<c.wind+c.strike+c.follow?'follow':'recovery'}
function pose(a){
 const s=a.c.scale,Y=a.yaw,v=a.anim,walk=a.blend,ph=a.phase,baseF=forward(Y),baseR=right(Y);
 const weight=a.weight||0;const hipBase=add([a.root[0],.85*s,a.root[2]],mul(baseR,.055*s*weight));
 const drop=(v.drop+.035*walk*(1-Math.cos(ph*2)))*s;
 const hips=a.feet.map(f=>add(hipBase,mul(baseR,f.side*.16*s)));
 // Keep support anchors reachable by moving the pelvis, never by sliding planted feet.
 let pelvisY=hipBase[1]-drop;for(let i=0;i<2;i++){const f=a.feet[i],h=hips[i],dx=h[0]-f.p[0],dz=h[2]-f.p[2],reach=.99*s;pelvisY=Math.min(pelvisY,f.p[1]+Math.sqrt(Math.max(.14*s*s,reach*reach-dx*dx-dz*dz)));}
 const pelvis=[hipBase[0],pelvisY,hipBase[2]];
 const torsoYaw=Y+v.twist+.10*Math.sin(ph)*walk, fr=forward(torsoYaw), rr=right(torsoYaw);
 const spineDir=unit(add([0,1,0],add(mul(fr,v.lean+.08*walk),mul(rr,.035*Math.sin(ph)*walk-.047*weight))));
 const chest=add(pelvis,mul(spineDir,.48*s)),neck=add(chest,mul(spineDir,.15*s)),head=add(neck,mul(spineDir,.14*s));
 const legs=a.feet.map(f=>{let hip=add(pelvis,mul(baseR,f.side*.16*s));let ankle=add(f.p,[0,.055*s,0]);let k=twoBone(hip,ankle,.50*s,.50*s,baseF);return{hip,knee:k.joint,ankle:k.end,foot:copy(f.p),footYaw:f.yaw,footPitch:f.swing?Math.min(.25,f.p[1]/(.32*s))*Math.sin(2*Math.PI*f.u):0,stance:!f.swing,error:k.error}});
 const shoulderR=add(chest,mul(rr,.29*s)),shoulderL=add(chest,mul(rr,-.29*s));
 // Both arms are rigid articulated chains; hands/weapon hilt share the same joint.
 const handTargetR=add(shoulderR,add(mul(rr,(.25+.12*Math.max(0,-v.reach/.16)+.05*v.guard)*s),add(mul(fr,(.36+.45*v.reach+.045*Math.sin(ph)*walk)*s),[0,(-.19+.09*v.guard)*s,0])));
 const handTargetL=add(shoulderL,add(mul(rr,-.12*s),add(mul(fr,(.25+.18*v.guard)*s),[0,-.28*s,0])));
 const ar=twoBone(shoulderR,handTargetR,.32*s,.31*s,mul(rr,1)),al=twoBone(shoulderL,handTargetL,.32*s,.31*s,mul(rr,-1));
 const bladeLength=(a.kind==='boss'?1.60:1.28)*s, minPitch=Math.asin(clamp((.035*s-ar.end[1])/bladeLength,-1,1)),pitch=Math.max(v.bladePitch,minPitch);
 const bladeDir=unit(add(mul(forward(torsoYaw+v.bladeYaw),Math.cos(pitch)),[0,Math.sin(pitch),0]));
 const sword={hilt:ar.end,tip:add(ar.end,mul(bladeDir,bladeLength)),dir:bladeDir};
 const shield={center:add(al.end,mul(fr,.09*s)),normal:fr};
 return{pelvis,chest,neck,head,yaw:Y,torsoYaw,spineDir,legs,arms:[{shoulder:shoulderL,elbow:al.joint,hand:al.end},{shoulder:shoulderR,elbow:ar.joint,hand:ar.end}],sword,shield,cape:a.cape,phase:phase(a)};
}
function update(a,input={},dt=STEP,target=null){
 const c=a.c,s=c.scale;a.lastEvents=[];a.time+=dt;
 if(input.attack){if(!a.attack&&!a.hitstop)startAttack(a);else a.buffer=.26;}
 if(a.hitstop>0){a.hitstop=Math.max(0,a.hitstop-dt);return a.pose;}
 a.buffer=Math.max(0,a.buffer-dt);
 let dx=input.x||0,dz=input.z||0,m=Math.hypot(dx,dz),want=m>0?mul([dx,0,dz],c.speed/m):[0,0,0];
 const oldRoot=copy(a.root);
 if(a.attack){
  let q=a.attack.t,cum=t=>c.travel*smooth(t/c.wind)+.10*s*smooth((t-c.wind)/c.strike);
  a.attack.t+=dt;let delta=cum(a.attack.t)-cum(q);a.root=add(a.root,mul(forward(a.attack.yaw),delta));a.yaw=a.attack.yaw;a.vel=dampVec(a.vel,[0,0,0],20,dt);
  const duration=c.wind+c.strike+c.follow+c.recover;
  if(a.attack.t>=duration-.12&&a.buffer>0){a.anim=attackPose(a);startAttack(a);}
  else if(a.attack.t>=duration-.10&&m){a.anim=attackPose(a);a.attack=null;a.lastEvents.push('move-cancel');}else if(a.attack.t>=duration){a.attack=null;a.lastEvents.push('attack-end');}
 }else{
  if(m){const targetYaw=Math.atan2(dx,dz);const turn=angle(a.yaw,targetYaw);a.yaw+=clamp(turn,-c.turn*dt,c.turn*dt);const turnFactor=.30+.70*Math.max(0,Math.cos(turn))**2;want=mul(want,turnFactor);}
  a.vel=dampVec(a.vel,want,m?14:20,dt);
  a.root=add(a.root,mul(a.vel,dt));
 }
 let moving=!a.attack&&len(a.vel)>.09;
 // Update airborne foot along a fixed arc. Planted feet stay in world coordinates.
 for(const f of a.feet){if(f.swing){f.u=Math.min(1,f.u+dt/f.duration);let k=smooth(f.u);f.p=mix(f.from,f.to,k);f.yaw=lerp(f.fromYaw,f.toYaw,k);f.p[1]=lerp(f.from[1],0,k)+.13*s*Math.sin(Math.PI*f.u)**1.25;if(f.u>=1){f.p=copy(f.to);f.swing=false;f.contact=copy(f.p);a.lastEvents.push('plant');}}}
 if(!a.feet.some(f=>f.swing)&&!a.attack){
  const lead=c.step*1.50;const predicted=moving?add(mul(want,lead),mul(sub(a.vel,want),(1-Math.exp(-14*lead))/14)):[0,0,0];let goals=a.feet.map(f=>add(footTarget(a,f,0),predicted)),err=a.feet.map((f,i)=>len(sub(f.p,goals[i])));let i=a.footIndex;
  if(err[1-i]>err[i]+.12*s)i=1-i;
  if(moving||err[i]>.075*s){startStep(a,i,goals[i],moving?c.step:.22);a.footIndex=1-i;}
 }
 // Project root into the intersection of reachable foot discs. This limits extreme
 // reversals and preserves planted feet rather than stretching the limb.
 const sideAxis=right(a.yaw),budget=.82*s;
 for(let pass=0;pass<8;pass++)for(const f of a.feet){let hip=add(a.root,mul(sideAxis,f.side*.16*s)),delta=[hip[0]-f.p[0],0,hip[2]-f.p[2]],dist=len(delta);if(dist>budget)a.root=sub(a.root,mul(delta,(dist-budget)/dist));}
 const moved=sub(a.root,oldRoot),v=len(moved)/dt;
 if(!a.attack)a.vel=dampVec(a.vel,mul(moved,1/dt),28,dt);
 const airborne=a.feet.find(f=>f.swing);const weightTarget=airborne?-airborne.side*Math.sin(Math.PI*airborne.u):0;a.weight=damp(a.weight||0,weightTarget,16,dt);a.phase+=len(moved)*TAU/(1.12*s);a.blend=damp(a.blend,clamp(v/c.speed,0,1)*(a.attack?.22:1),14,dt);
 a.anim=a.attack?attackPose(a):Object.fromEntries(Object.keys(IDLE).map(k=>[k,damp(a.anim[k],IDLE[k],20,dt)]));
 // Delayed damped secondary motion, driven by body and attack, not independent jitter.
 let capeGoal=clamp(len(a.vel)*.16+a.anim.twist*.28,-.3,.65);
 a.capeV+=(capeGoal-a.cape)*48*dt-a.capeV*10*dt;a.cape+=a.capeV*dt;
 a.cam=dampVec(a.cam,a.root,9,dt);const P=pose(a);
 if(target&&phase(a)==='strike'&&!a.hitThisAttack){
  const points=target.points||[target.center],radius=target.radius;
  const prev=a.prevSword||P.sword.tip,prevH=a.prevHilt||P.sword.hilt,start=add(P.sword.hilt,mul(P.sword.dir,.095*s)),prevStart=add(prevH,mul(unit(sub(prev,prevH)),.095*s));
  if(points.some(point=>Math.min(triangleDistance(point,prevStart,prev,P.sword.tip),triangleDistance(point,prevStart,P.sword.tip,start))<=radius+.015*s)){
   a.hitThisAttack=true;a.hits++;a.hitstop=.045;a.lastEvents.push('hit');target.hits=(target.hits||0)+1;
  }
 }
 a.prevSword=copy(P.sword.tip);a.prevHilt=copy(P.sword.hilt);a.pose=P;return P;
}
function dampVec(a,b,k,dt){return a.map((x,i)=>damp(x,b[i],k,dt))}
const api={STEP,CONFIG,create,update,pose,phase,twoBone,triangleDistance,vec:{add,sub,mul,dot,len,unit,cross,mix,forward,right,angle,clamp,smooth}};
if(typeof module!=='undefined')module.exports=api;else global.MotionCore=api;
})(typeof window!=='undefined'?window:globalThis);
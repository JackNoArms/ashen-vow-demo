import * as T from 'three';import {moves,sample} from './moves.js';
export const motionMap=new Map(moves.map(m=>[m.id,m]));
export function createMotion(model,clips){
const root=model.root,body=new T.Group(),bones=model.bones,base={},basePoints={},attackPoses=[];root.add(body);body.add(model.rig);let active=moves[0];
model.stop();let mixer=model.mixer,idle=clips.find(c=>c.name==='idle')||clips.find(c=>c.name==='sword_idle'),act=mixer.clipAction(idle);act.reset().play();mixer.setTime(Math.min(.16,idle.duration*.2));root.updateMatrixWorld(true);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),smooth=x=>x*x*(3-2*x);
const wp=o=>o.getWorldPosition(V()),wq=o=>o.getWorldQuaternion(Q());

for(let [n,b] of Object.entries(bones)){base[n]={q:b.quaternion.clone(),p:b.position.clone(),worldQ:wq(body).invert().multiply(wq(b))};basePoints[n]=body.worldToLocal(wp(b))}
mixer.stopAllAction();let attack=clips.find(c=>c.name==='sword_attack'),aa=mixer.clipAction(attack);aa.reset().play();for(let i=0;i<=40;i++){mixer.setTime(attack.duration*i/41);let obj={};for(let n of Object.keys(bones))if(/Arm|Hand|Shoulder/.test(n))obj[n]=bones[n].quaternion.clone();attackPoses.push(obj)}mixer.stopAllAction();
function poseReset(){for(let [n,b] of Object.entries(bones)){b.quaternion.copy(base[n].q);b.position.copy(base[n].p)}}
function aim(b,child,p){b.updateWorldMatrix(true,true);let d=wp(child).sub(wp(b)).normalize(),v=p.clone().sub(wp(b)).normalize();if(!d.lengthSq()||!v.lengthSq())return;let q=Q().setFromUnitVectors(d,v).multiply(wq(b)),parent=wq(b.parent);b.quaternion.copy(parent.invert().multiply(q));b.updateWorldMatrix(true,true)}
function rot(b,axis,a){if(!b||!a)return;let w=axis.clone().applyQuaternion(wq(body)),p=wq(b.parent);let q=Q().setFromAxisAngle(w,a).multiply(wq(b));b.quaternion.copy(p.invert().multiply(q));b.updateWorldMatrix(true,true)}
function solveLeg(side,p,air){let h=bones[side+'UpLeg'],k=bones[side+'Leg'],f=bones[side+'Foot'];if(!h||!k||!f)return;
let goal=basePoints[side+'Foot'].clone(),sgn=side==='Left'?1:-1;
goal.x+=sgn*(p.crouch*.09+p.tuck*.08)+p.step*.13*sgn;goal.z+=p.step*.30*sgn+air*(p.tuck*.30+(side==='Left'?.09:-.13));goal.y+=air*(p.tuck*.42+(side==='Left'?.08:0));
let rb=Math.sin(p.roll*.5)**2;goal.y+=.39*rb;goal.z+=.20*rb;
if(active.id[0]!=='P'){let cycle=.32,offset=side==='Left'?0:cycle/2,phase=(p.t+offset)%cycle,contact=p.t-phase;let a=sample(active,Math.max(0,contact+.07)),b=sample(active,Math.min(active.duration,contact+cycle+.07)),u=Math.max(0,(phase-.16)/.16),w=smooth(u),fade=Math.min(1,p.t/.08,(active.duration-p.t)/.13)*(1-smooth(Math.min(1,p.y/.13)))*(1-smooth(Math.min(1,rb/.18)));let x=a.x+(b.x-a.x)*w-p.x,z=a.z+(b.z-a.z)*w-p.z;let scale=Math.min(1,.26/Math.max(.001,Math.hypot(x,z)));goal.x+=x*scale*fade;goal.z+=z*scale*fade;goal.y+=Math.sin(Math.PI*u)*.12*fade;}
let target=body.localToWorld(goal),a=wp(h),b=wp(k),c=wp(f),l1=a.distanceTo(b),l2=b.distanceTo(c),dir=target.clone().sub(a),d=T.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.002,l1+l2-.003);dir.normalize();let pole=V(0,0,1).applyQuaternion(wq(body));pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<.001)pole=V(1,0,0);pole.normalize();let n=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-n*n)),mid=a.clone().addScaledVector(dir,n).addScaledVector(pole,height),end=a.clone().addScaledVector(dir,d);
aim(h,k,mid);aim(k,f,end);let desired=wq(body).multiply(base[side+'Foot'].worldQ);if(air)desired.multiply(Q().setFromAxisAngle(V(1,0,0),-.3*air));f.quaternion.copy(wq(f.parent).invert().multiply(desired));f.updateWorldMatrix(true,true);
}

function pose(m,tt,short=false,heightScale=1){
let p=sample(m,tt,short);p.y*=heightScale;active=m;poseReset();body.position.set(0,0,0);body.rotation.set(0,0,0);body.updateWorldMatrix(true,true);
const air=p.y>0.001?Math.min(1,p.y/.22):0,rolling=p.roll>.001&&p.roll<Math.PI*2-.001,rb=Math.sin(p.roll*.5)**2;
if(p.arm){let phase=T.MathUtils.clamp(.46+p.arm*.35,0,1),f=phase*(attackPoses.length-1),i=Math.floor(f),pose=attackPoses[i],next=attackPoses[Math.min(i+1,attackPoses.length-1)],w=Math.min(1,Math.abs(p.arm)*1.4);for(let n of Object.keys(pose)){bones[n].quaternion.slerp(pose[n].clone().slerp(next[n],f-i),w)}}
let hips=bones.Hips;let hp=basePoints.Hips.clone();hp.y-=p.crouch*.55+.26*rb;hp.z+=p.lean*.09;hips.position.copy(hips.parent.worldToLocal(body.localToWorld(hp)));
body.updateWorldMatrix(true,true);rot(hips,V(0,1,0),p.twist*.30);rot(bones.Spine,V(1,0,0),p.lean*.60+.38*rb);rot(bones.Spine1,V(1,0,0),p.lean*.40+.32*rb);rot(bones.Spine2,V(0,1,0),p.twist*.60);
rot(bones.Head,V(1,0,0),-p.lean*.21);if(!p.arm){rot(bones.RightArm,V(1,0,0),-.25*p.tuck-.10*p.lean-.4*rb);rot(bones.LeftArm,V(1,0,0),-.20*p.tuck-.4*rb);rot(bones.RightForeArm,V(1,0,0),-.25*p.tuck-.55*rb);rot(bones.LeftForeArm,V(1,0,0),-.20*p.tuck-.55*rb)}
solveLeg('Left',p,air);solveLeg('Right',p,air);
if(rolling){body.rotation.x=p.roll;body.updateWorldMatrix(true,true);const center=basePoints.Hips.clone(),rotated=center.clone().applyEuler(body.rotation);body.position.copy(center.sub(rotated));body.updateWorldMatrix(true,true);let low=Infinity;for(let b of Object.values(bones))low=Math.min(low,wp(b).y);body.position.y+=Math.max(0,root.getWorldPosition(V()).y+.12-low)*Math.min(1,rb*9);}
else if(p.roll>6.05){body.rotation.x=0;}
body.position.y+=p.y;body.updateWorldMatrix(true,true);

return p;}
function armAim(side,goal,poleLocal){let h=bones[side+'Arm'],k=bones[side+'ForeArm'],f=bones[side+'Hand'];root.updateMatrixWorld(true);let a=wp(h),b=wp(k),c=wp(f),l1=a.distanceTo(b),l2=b.distanceTo(c),target=body.localToWorld(goal.clone()),d=target.clone().sub(a),dist=T.MathUtils.clamp(d.length(),Math.abs(l1-l2)+.002,l1+l2-.002);d.normalize();let pole=poleLocal.clone().applyQuaternion(wq(body));pole.addScaledVector(d,-pole.dot(d));if(pole.lengthSq()<.001)pole=V(0,1,0);pole.normalize();let n=(l1*l1-l2*l2+dist*dist)/(2*dist),mid=a.clone().addScaledVector(d,n).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-n*n))),end=a.clone().addScaledVector(d,dist);aim(h,k,mid);aim(k,f,end);}
function gesture(style,phase){poseReset();body.position.set(0,0,0);body.rotation.set(0,0,0);root.updateMatrixWorld(true);let v=Math.sin(Math.PI*T.MathUtils.clamp(phase,0,1)),height=model.profile.height,head=basePoints.Head.clone(),l=basePoints.LeftArm.clone(),r=basePoints.RightArm.clone(),lh=basePoints.LeftHand.clone(),rh=basePoints.RightHand.clone(),sx=Math.sign(l.x-r.x)||1;let left=lh.clone(),right=rh.clone();if(style==='bow'){let draw=Math.min(1,phase/.50);left.lerp(l.clone().add(V(-sx*.04,-.03,height*.29)),v);right.lerp(head.clone().add(V(-sx*.11,-height*.09,.03-height*.06*draw)),v);rot(bones.Spine2,V(0,1,0),-.32*v);}else if(style==='throw'){let p=phase<.55?phase/.55:(1-phase)/.45;right.lerp(r.clone().add(V(-sx*.12,height*.25*(1-phase),height*(phase<.55?-.17:.30))),Math.min(1,p*1.7));left.lerp(l.clone().add(V(sx*.12,-.12,.26)),v*.6);rot(bones.Spine2,V(0,1,0),.32*Math.sin(phase*Math.PI*2));}else if(style==='daggers'){let f=phase<.5?phase*2:(phase-.5)*2,sw=Math.sin(Math.PI*f);let lead=phase<.5;left.lerp(l.clone().add(V(lead?sx*.18:-sx*.18,-.17,.32)),lead?v*.5:sw);right.lerp(r.clone().add(V(lead?sx*.19:-sx*.19,-.17,.32)),lead?sw:v*.5);rot(bones.Spine2,V(0,1,0),.50*Math.sin(phase*Math.PI*2));}else if(style==='parry'||style==='guard'){left.lerp(l.clone().add(V(-sx*.14,-.10,.32)),style==='guard'?.88:v);right.lerp(r.clone().add(V(-sx*.04,-.25,.13)),v*.3);}else if(style==='heal'){right.lerp(head.clone().add(V(-sx*.11,-.14,.22)),v);left.lerp(l.clone().add(V(-sx*.15,-.12,.22)),v);}
armAim('Left',left,V(sx,-.7,0));armAim('Right',right,V(-sx,-.7,0));}
return {pose,gesture,begin(){model.stop();poseReset()},end(){body.position.set(0,0,0);body.rotation.set(0,0,0);poseReset()},get body(){return body}};
}
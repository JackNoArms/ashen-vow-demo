import * as T from 'three';
export function createAscii(renderer){
const ramp=' .,:;irsXAhMHGS#9B&@',N=ramp.length,cellW=24,cellH=40,atlas=document.createElement('canvas');atlas.width=N*cellW;atlas.height=cellH;
const c=atlas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,atlas.width,atlas.height);c.fillStyle='#fff';c.font='32px monospace';c.textAlign='center';c.textBaseline='middle';for(let i=0;i<N;i++)c.fillText(ramp[i],i*cellW+cellW/2,cellH/2+1);
const tex=new T.CanvasTexture(atlas);tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;
function target(){let t=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});t.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);return t}
const ground=target(),actors=target(),screen=new T.Scene(),cam=new T.Camera();const uniforms={uGround:{value:ground.texture},uActors:{value:actors.texture},uGD:{value:ground.depthTexture},uAD:{value:actors.depthTexture},uAtlas:{value:tex},uGrid:{value:new T.Vector2()},uFine:{value:new T.Vector2()},uFineTexel:{value:new T.Vector2()},uCount:{value:N}};
const shader=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
precision highp float;
varying vec2 vUv;uniform sampler2D uGround,uActors,uGD,uAD,uAtlas;uniform vec2 uGrid,uFine,uFineTexel;uniform float uCount;
vec3 displayColor(vec3 x){x=max(x,vec3(0.))*1.15;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(.4545));}
float ink(float n,vec2 f){return texture2D(uAtlas,vec2((n+clamp(f.x,.025,.975))/uCount,clamp(f.y,.025,.975))).r;}
vec2 center(vec2 grid){return (floor(vUv*grid)+.5)/grid;}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){vec2 g=center(uGrid),f=fract(vUv*uGrid);vec3 c=displayColor(texture2D(uGround,g).rgb);float l=luma(c);float n=floor(pow(clamp((l-.10)/.90,0.,1.),.88)*(uCount-1.));vec3 bg=vec3(.025,.044,.037);vec3 outc=mix(bg,clamp(c*1.10,0.,1.),ink(n,f)*.92);
vec2 a=center(uFine);vec4 v=texture2D(uActors,a);float dep=texture2D(uAD,a).r,terrain=texture2D(uGD,a).r;
if(v.a>.07&&dep<=terrain+.0011){vec3 ac=displayColor(v.rgb/max(v.a,.08));float lum=max(luma(ac),max(ac.r,max(ac.g,ac.b))*.72);float k=clamp(floor(pow(clamp(lum,0.,1.),.57)*(uCount-1.)),6.,uCount-1.);vec3 bright=clamp(pow(ac,vec3(.58))*1.38+vec3(.32,.30,.26),0.,1.);vec3 glyph=mix(vec3(.075,.085,.072)+ac*.18,bright,pow(ink(k,fract(vUv*uFine)),.52));outc=mix(outc,glyph,smoothstep(.05,.72,v.a));}gl_FragColor=vec4(outc,1.);}
`});screen.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
let quality=1;function resize(w,h){const scale=quality===0?.48:quality===1?.66:.9;const tw=Math.max(1,Math.round(w*scale)),th=Math.max(1,Math.round(h*scale));ground.setSize(tw,th);actors.setSize(tw,th);let cols=Math.max(70,Math.round(w/(quality===0?6.8:5.5))),fine=Math.max(100,Math.round(w/(quality===0?4.6:quality===1?3.6:3.0)));uniforms.uGrid.value.set(cols,Math.max(1,Math.round(h/w*cols*.54)));uniforms.uFine.value.set(fine,Math.max(1,Math.round(h/w*fine*.56)));uniforms.uFineTexel.value.set(1/tw,1/th)}
function render(scene,camera){let bg=scene.background,fog=scene.fog;camera.layers.set(0);renderer.setRenderTarget(ground);renderer.render(scene,camera);scene.background=null;scene.fog=null;camera.layers.set(1);renderer.setClearColor(0,0);renderer.setRenderTarget(actors);renderer.render(scene,camera);scene.background=bg;scene.fog=fog;renderer.setRenderTarget(null);renderer.render(screen,cam)}
return {resize,render,setQuality(q){quality=q},get quality(){return quality},get size(){return [ground.width,ground.height]}}}
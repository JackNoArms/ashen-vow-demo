// Gameplay profiles and move dispatch; independent of rendering.
export const rules={
warrior:{jump:'P01',dodge:'E03',attackTime:.68,moveTime:1,moveScale:1,heightScale:1,skill:'Parry',secondary:'Guarda',ultimate:'Juramento da lâmina',desc:'Espada de uma mão e escudo. Vida e dano altos, armadura leve; defenda no instante certo.',energy:100},
obelisk:{jump:'P04',dodge:'E01',attackTime:1.02,moveTime:1.34,moveScale:.78,heightScale:.66,skill:'Onda sísmica',secondary:'Guarda pesada',ultimate:'Colapso',desc:'Armadura maciça e Zweihänder. Pouca vida, muita mitigação e dano; o pouso abala o chão.',energy:100},
alchemist:{jump:'P01',dodge:'E10',attackTime:.75,moveTime:.96,moveScale:1,heightScale:.88,skill:'Elixir de cura',secondary:'Nuvem ácida',ultimate:'Grande transmutação',desc:'Frascos e reagentes. Pouca vida, proteção média, dano em área e cura limitada.',energy:100},
assassin:{jump:'P01',dodge:'E05',attackTime:.46,moveTime:.83,moveScale:1.14,heightScale:1.15,skill:'Marca da caça',secondary:'Arco / adagas',ultimate:'Execução',desc:'Arco para pressionar à distância, adagas gêmeas para cortes velozes. Alta mobilidade e pouca proteção.',energy:100}
};
export function skillCost(id){return id.startsWith('C')?28:id.startsWith('P')?20:16}
export function allowedTechnique(id,{nearWall=false,nearVault=false,lastDamage=99}={}){if(id==='P07'&&!nearWall)return 'Aproxime-se da parede de treino';if(id==='P10'&&!nearVault)return 'Aproxime-se da barreira baixa';if(id==='E09'&&lastDamage>.8)return 'Use logo após receber um golpe';return ''}
export function mitigated(raw,armor){return Math.max(1,Math.round(raw*(1-armor)))}
export function heading(dx,dz,fallback=0){return Math.hypot(dx,dz)>.05?Math.atan2(dx,dz):fallback}
export function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
export function protection(id,m,t,type,y){if(id==='P03')return type==='low'&&y>.36;if(id==='E07')return type==='projectile'&&!!m.safe&&t>=m.safe[0]&&t<=m.safe[1];if(id==='E10')return type==='high'&&t>.10&&t<.40;if(type==='low'&&y>.36)return true;if(id==='E06')return false;return !!m.safe&&t>=m.safe[0]&&t<=m.safe[1]&&type!=='radial'}
import * as THREE from 'three';
import './style.css';

// Sperm Race: a non-graphic, arcade-style branching-route prototype.
// Each map is a directed graph. The player's choices select an outgoing edge;
// AI racers choose independently. Terminal nodes represent the four endings.

const $ = (id) => document.getElementById(id);
const gameHost = $('game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x091326);
scene.fog = new THREE.Fog(0x091326, 18, 65);

const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 150);
camera.position.set(0, 8, 17);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
gameHost.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9ecaff, 0x142039, 2.0));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(-5, 12, 8); keyLight.castShadow = true; scene.add(keyLight);
const fill = new THREE.PointLight(0x43baff, 35, 40); fill.position.set(5, 5, -10); scene.add(fill);

const mat = (color, roughness=.55, metalness=.05) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const tunnelMat = mat(0x294d70, .7, .1);
const glowMat = new THREE.MeshStandardMaterial({color:0x58c7ff, emissive:0x124b80, roughness:.3});
const playerMat = new THREE.MeshStandardMaterial({color:0x8ce8ff, emissive:0x145b75, roughness:.3});
const aiColors = [0xffb56b,0xff83b8,0xa7ff9a,0xc4a2ff,0xffe28a];

let graph = null, racers = [], player = null, active = true, paused = false;
let junctionOpen = false, currentNode = null, startTime = 0, elapsed = 0;
let boost = 100, stamina = 100, boostActive = 0, staminaActive = 0;
let playerDistance = 0, junctionCount = 0, raceEnded = false;
const TOTAL_AI = 19;
const routeLength = 9;
const endings = ['toilet','mouth','egg','condom'];
const endingLabels = {toilet:'TOILET',mouth:'MOUTH',egg:'FERTILIZED EGG',condom:'CONDOM'};

function clearSceneObjects() {
  for (const obj of [...scene.children]) {
    if (obj.userData.gameObject) { scene.remove(obj); disposeObject(obj); }
  }
}
function disposeObject(obj) {
  obj.traverse?.(o => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose()); });
}
function addGameObject(obj) { obj.userData.gameObject = true; scene.add(obj); return obj; }

function makeSperm(color=0x8ce8ff) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.22,16,12), mat(color,.25,.1));
  body.scale.set(1.35,.85,1); body.castShadow = true; group.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.045,8,8), mat(0x10233b));
  eye.position.set(.1,.09,.17); group.add(eye);
  const tailGeo = new THREE.BufferGeometry();
  const points = [];
  for(let i=0;i<18;i++) points.push(new THREE.Vector3(-.25-i*.065, Math.sin(i*.55)*.09, 0));
  tailGeo.setFromPoints(points);
  const tail = new THREE.Line(tailGeo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.8}));
  group.add(tail); group.userData.tail=tail;
  return group;
}

// Build a branching graph in 3D. Main progression is along negative Z.
// Each level has three branches; edges may reconnect to a later level.
function generateGraph() {
  const nodes = new Map(); let id = 0;
  const add = (level, lane, terminal=null) => {
    const n={id:id++,level,lane,terminal,edges:[]};
    n.position=new THREE.Vector3((lane-1)*4.4, Math.sin(level*.7+lane)*.45, -level*routeLength);
    nodes.set(n.id,n); return n;
  };
  const levels = [];
  for(let l=0;l<7;l++) {
    levels[l]=[];
    for(let lane=0;lane<3;lane++) levels[l].push(add(l,lane));
  }
  const start=add(-1,1); start.position.set(0,0,routeLength);
  start.edges=[levels[0][1]];
  for(let l=0;l<6;l++) {
    for(let lane=0;lane<3;lane++) {
      const n=levels[l][lane];
      const candidates=levels[l+1].filter((_,idx)=>Math.abs(idx-lane)<=1);
      // Every route advances; some edges reconnect to make route choices meaningful.
      n.edges=[...candidates].sort(()=>Math.random()-.5).slice(0,Math.min(2,candidates.length));
      if(!n.edges.length) n.edges=[levels[l+1][lane]];
      if(Math.random()<.25 && l<5) n.edges.push(levels[Math.min(l+2,6)][lane]);
    }
  }
  // Last level leads to one of four distinct terminal nodes.
  const terminals=endings.map((kind,i)=>{
    const t=add(7,i-1.5,kind);
    t.position.set((i-1.5)*5.2,0,-7*routeLength-5);
    return t;
  });
  levels[6].forEach((n,i)=> {
    const shuffled=[...terminals].sort(()=>Math.random()-.5);
    n.edges=[shuffled[0],shuffled[1]];
  });
  // Ensure every ending has at least one incoming connection.
  terminals.forEach((t,i)=>levels[6][i%3].edges.push(t));
  return {nodes,start,terminals};
}

function createWorld() {
  clearSceneObjects();
  graph=generateGraph();
  // Render graph edges as glowing curved tube paths.
  for(const n of graph.nodes.values()) {
    for(const e of n.edges) {
      const mid=n.position.clone().lerp(e.position,.5); mid.y+=.9;
      const curve=new THREE.QuadraticBezierCurve3(n.position,mid,e.position);
      const tube=new THREE.Mesh(new THREE.TubeGeometry(curve,18,.12,8,false),tunnelMat);
      addGameObject(tube);
      const bead=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),glowMat);
      bead.position.copy(n.position); addGameObject(bead);
    }
  }
  // Node markers.
  for(const n of graph.nodes.values()) {
    const orb=new THREE.Mesh(new THREE.SphereGeometry(n.terminal?.65:.25,16,12), n.terminal?mat(n.terminal==='egg'?0xffd36a:n.terminal==='mouth'?0xff8cb6:n.terminal==='condom'?0xe7edf5:0x8bd3ff):glowMat);
    orb.position.copy(n.position); addGameObject(orb);
    if(n.terminal) {
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.95,.09,8,28),mat(n.terminal==='egg'?0xffd36a:0x7894b8));
      ring.position.copy(n.position); addGameObject(ring);
    }
  }
  // Background particles.
  const starGeo=new THREE.BufferGeometry(), pts=[];
  for(let i=0;i<450;i++) pts.push((Math.random()-.5)*32,(Math.random()-.5)*18,-Math.random()*85);
  starGeo.setFromPoints(pts);
  const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0x83b9df,size:.055,transparent:true,opacity:.65}));
  addGameObject(stars);
}

function makeRacer(isPlayer=false,index=0) {
  const mesh=makeSperm(isPlayer?0x8ce8ff:aiColors[index%aiColors.length]);
  addGameObject(mesh);
  return {mesh,node:graph.start,next:graph.start.edges[0],edgeT:0,speed:isPlayer?4.2:3.3+Math.random()*1.5,isPlayer,done:false,place:null,route:[],distance:0,choiceWait:0};
}
function startRace() {
  createWorld();
  racers=[];
  player=makeRacer(true,0);
  for(let i=0;i<TOTAL_AI;i++) racers.push(makeRacer(false,i));
  racers.unshift(player);
  active=true; paused=false; junctionOpen=false; currentNode=null; raceEnded=false;
  startTime=performance.now(); elapsed=0; boost=100; stamina=100; boostActive=0; staminaActive=0;
  playerDistance=0; junctionCount=0;
  $('junctionPanel').classList.add('hidden'); $('resultPanel').classList.add('hidden');
  $('raceStatus').textContent='Race in progress';
  updateHud();
}

function chooseEdge(racer, edgeIndex=null) {
  if(!racer.node?.edges?.length) return;
  const edges=racer.node.edges;
  let target;
  if(racer.isPlayer && edgeIndex!==null) target=edges[Math.min(edgeIndex,edges.length-1)];
  else target=edges[Math.floor(Math.random()*edges.length)];
  racer.next=target; racer.edgeT=0; racer.route.push(target.id);
}
function clueFor(edge,index) {
  const clues=['A faint blue current','A distant glow','Movement in the distance','A warmer-looking tunnel','A gentle flowing current','A dim passage'];
  return clues[(edge.id*3+index*2)%clues.length];
}
function openJunction(node) {
  if(junctionOpen||raceEnded) return;
  junctionOpen=true; currentNode=node; paused=false;
  $('junctionPanel').classList.remove('hidden');
  const choices=[0,1,2];
  choices.forEach((idx)=>{
    const edge=node.edges[idx] || node.edges[idx%node.edges.length];
    const btn=document.querySelector(`[data-choice="${idx}"]`);
    btn.disabled=!edge;
    btn.style.opacity=edge?1:.35;
    $(`clue${idx}`).textContent=edge?clueFor(edge,idx):'No tunnel';
  });
  $('raceStatus').textContent='Choose a tunnel';
}
document.querySelectorAll('[data-choice]').forEach(btn=>btn.addEventListener('click',()=>{
  if(!junctionOpen||!currentNode)return;
  const idx=Number(btn.dataset.choice);
  chooseEdge(player,idx);
  junctionOpen=false; junctionCount++;
  $('junctionPanel').classList.add('hidden');
  $('raceStatus').textContent='Race in progress';
}));

function finishRacer(racer,terminal) {
  racer.done=true; racer.terminal=terminal.terminal;
  const finished=racers.filter(r=>r.done).length;
  racer.place=finished;
  if(racer.isPlayer) endPlayerRace(terminal.terminal);
}
function endPlayerRace(kind) {
  if(raceEnded)return;
  raceEnded=true; active=false; junctionOpen=false;
  $('junctionPanel').classList.add('hidden');
  const won=kind==='egg';
  $('resultTitle').textContent=won?'CHAMPION!':'RACE OVER!';
  $('resultTitle').style.color=won?'#9ff0b5':'#ff9da9';
  const messages={
    egg:'You reached the egg and won the race!',
    toilet:'Wrong destination! The race ends at the toilet.',
    mouth:'You took the wrong turn and reached the mouth destination.',
    condom:'A hand picks up the condom and tosses it into a nearby bin. You got thrown away!'
  };
  $('resultText').textContent=messages[kind];
  const pos=player.place || (racers.filter(r=>r.done).length+1);
  $('resultStats').innerHTML=`Destination: <b>${endingLabels[kind]}</b><br>Race position: <b>${pos}</b><br>Distance travelled: <b>${Math.round(player.distance)} units</b><br>Junctions crossed: <b>${junctionCount}</b><br>Time: <b>${elapsed.toFixed(1)} seconds</b>`;
  $('resultPanel').classList.remove('hidden');
  $('raceStatus').textContent=won?'Victory!':'Race finished';
  showEndingDecoration(kind);
}
function showEndingDecoration(kind) {
  // Simple stylized 3D end-card prop; replace with custom models/animation later.
  if(kind==='egg') {
    const glow=new THREE.PointLight(0xffd36a,80,20); glow.position.copy(player.mesh.position); addGameObject(glow);
  } else if(kind==='condom') {
    const bin=new THREE.Mesh(new THREE.CylinderGeometry(.8,.65,1.2,24,1,true),mat(0x8795a8));
    bin.position.copy(player.mesh.position).add(new THREE.Vector3(0,-.2,-2)); addGameObject(bin);
  } else if(kind==='mouth') {
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.3,16,40),mat(0xd86c91));
    ring.position.copy(player.mesh.position); ring.rotation.x=Math.PI/2; addGameObject(ring);
  } else {
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(1.1,.8,.8,24,1,true),mat(0xe8f2ff));
    bowl.position.copy(player.mesh.position); addGameObject(bowl);
  }
}

function updateRacer(r,dt) {
  if(r.done||!r.next)return;
  const from=r.node.position, to=r.next.position;
  let speed=r.speed;
  if(r.isPlayer && boostActive>0)speed*=1.85;
  if(r.isPlayer && staminaActive>0)speed*=1.2;
  const edgeLen=from.distanceTo(to);
  r.edgeT += (speed*dt)/Math.max(edgeLen,.01);
  const t=Math.min(r.edgeT,1);
  const pos=from.clone().lerp(to,t);
  pos.y+=Math.sin(performance.now()*.006+(r.isPlayer?0:r.mesh.id))*.12;
  r.mesh.position.copy(pos);
  r.mesh.rotation.y=Math.atan2(to.x-from.x,-(to.z-from.z));
  r.distance+=speed*dt;
  if(r.isPlayer) playerDistance=r.distance;
  if(r.edgeT>=1) {
    r.node=r.next; r.next=null; r.edgeT=0;
    if(r.node.terminal) {finishRacer(r,r.node);return;}
    if(r.isPlayer) {
      if(r.node.edges.length>1) openJunction(r.node);
      else chooseEdge(r,0);
    } else chooseEdge(r);
  }
}

function updateHud() {
  const finished=racers.filter(r=>r.done).length;
  const faster=racers.filter(r=>r!==player && (r.distance>player.distance || (r.done&&!player.done))).length;
  $('position').textContent=`${Math.min(TOTAL_AI+1,faster+1)} / ${TOTAL_AI+1}`;
  $('progress').textContent=`${Math.min(99,Math.round(player.distance/(routeLength*8)*100))}%`;
  $('time').textContent=`${elapsed.toFixed(1)}s`;
  $('boostMeter').textContent=boostActive>0?'ACTIVE':`${Math.round(boost)}%`;
  $('staminaMeter').textContent=staminaActive>0?'ACTIVE':`${Math.round(stamina)}%`;
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt=Math.min((now-(animate.last||now))/1000,.05); animate.last=now;
  if(active&&!paused&&!junctionOpen&&!raceEnded) {
    elapsed=(now-startTime)/1000;
    boost=Math.min(100,boost+dt*13); stamina=Math.min(100,stamina+dt*8);
    boostActive=Math.max(0,boostActive-dt); staminaActive=Math.max(0,staminaActive-dt);
    for(const r of racers) updateRacer(r,dt);
    updateHud();
  }
  if(player) {
    const target=player.mesh.position.clone().add(new THREE.Vector3(0,6,11));
    camera.position.lerp(target,.055);
    camera.lookAt(player.mesh.position.clone().add(new THREE.Vector3(0,0,-3)));
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

$('boostBtn').addEventListener('click',()=>{
  if(!active||junctionOpen||boost<35||boostActive>0)return;
  boost-=35; boostActive=2.5;
});
$('staminaBtn').addEventListener('click',()=>{
  if(!active||junctionOpen||stamina<45||staminaActive>0)return;
  stamina-=45; staminaActive=4;
});
$('pauseBtn').addEventListener('click',()=>{
  if(!active||raceEnded||junctionOpen)return;
  paused=!paused; $('pauseBtn').textContent=paused?'Resume':'Pause';
  $('raceStatus').textContent=paused?'Paused':'Race in progress';
});
$('playAgain').addEventListener('click',startRace);
$('newRace').addEventListener('click',startRace);

function resize() {
  const w=gameHost.clientWidth,h=gameHost.clientHeight;
  camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h);
}
new ResizeObserver(resize).observe(gameHost);
resize();
startRace();

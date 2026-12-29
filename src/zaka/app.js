import * as THREE from 'three';
import { atmosphere, gradeMaterials } from '../studio/atmosphere';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createOpeningSystem } from './openings.js';
import { createFurnitureSystem } from './furniture.js';
import { createStairRailSystem } from './stair-rails.js';

const canvas = document.getElementById('viewer');
const wrap = document.getElementById('viewer-wrap');
const loading = document.getElementById('loading');
const error = document.getElementById('error');
const panel = document.getElementById('config-panel');
const panelBackdrop = document.getElementById('panel-backdrop');
const panelOpen = document.getElementById('config-open');
const panelClose = document.getElementById('config-close');
const desktop = matchMedia('(min-width: 901px)');
function setPanelOpen(open, focus = true) {
  open = desktop.matches || open;
  panel.classList.toggle('is-open',open);
  panel.inert = !open;
  panel.setAttribute('aria-hidden',String(!open));
  panelBackdrop.hidden = desktop.matches || !open;
  panelOpen.setAttribute('aria-expanded',String(open));
  if (focus && !desktop.matches) (open ? panelClose : panelOpen).focus();
}
const syncPanel = () => setPanelOpen(false, false);
desktop.addEventListener('change', syncPanel);
syncPanel();
panelOpen.addEventListener('click',() => setPanelOpen(true));
panelClose.addEventListener('click',() => setPanelOpen(false));
panelBackdrop.addEventListener('click',() => setPanelOpen(false));
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && panel.classList.contains('is-open')) setPanelOpen(false);
});
const STORAGE_KEY='zaka-home-config-v7';
const defaults = { exterior:'darkWpc', paint:'lightWood', frame:'charcoal', flooring:'stone', roofFinish:'darkWpc', doorFinish:'lightWpc', windowFinish:'black', doorColor:'#b27b50', windowColor:'#b27b50', level:'all', roof:true, frontWalls:true, furniture:true, stair:true, openings:{} };
const palettes = {
  exterior:{darkWpc:'#ffffff',lightWpc:'#ffffff',white:'#e0e3dc',sand:'#c8bba5',graphite:'#596166',corten:'#ffffff',black:'#ffffff',darkWood:'#ffffff'},
  paint:{lightWood:'#ffffff',warmWhite:'#eee7db',cream:'#d7c6aa',sage:'#a9b5a4',clay:'#b88975',charcoal:'#525759'},
  frame:{charcoal:'#1b2a2f',bronze:'#665344'}
};
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { saved = {}; }
let state = {...defaults,...saved};
for (const key of ['exterior','paint','frame']) if (!palettes[key][state[key]]) state[key] = defaults[key];
delete state.deck;
if (!['all','ground','upper'].includes(state.level)) state.level='all';
if (!['wood','walnut','stone','concrete'].includes(state.flooring)) state.flooring=defaults.flooring;
if (!['darkWpc','lightWpc','steel'].includes(state.roofFinish)) state.roofFinish=defaults.roofFinish;
for(const key of ['doorFinish','windowFinish'])if(!['wood','darkWpc','lightWpc','white','black','custom'].includes(state[key]))state[key]=defaults[key];
for(const key of ['doorColor','windowColor'])if(!/^#[0-9a-f]{6}$/i.test(state[key]))state[key]=defaults[key];
for (const key of ['roof','frontWalls','furniture','stair']) state[key] = Boolean(state[key]);
if (!state.openings || typeof state.openings!=='object' || Array.isArray(state.openings)) state.openings={};
let model = null;
let tween = null;
let currentView = 'front';
let openingSystem = null;
let furnitureSystem = null;
let floorMaps = null;
let terraceMaps = null;
let exteriorMaps = null;
let paintMap = null;
let paintMaps = null;
let roofMaps = null;
let nature = null;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ecebe7');
scene.fog = new THREE.Fog('#e7eef0',32,60);
const camera = new THREE.PerspectiveCamera(42,1,.1,100);
const target = new THREE.Vector3(6.1,2.15,-1.65);
camera.position.set(-7.8,8.7,10.8);
const renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
const environmentFX = atmosphere(scene,6,.008,-2);
new HDRLoader().load('/container-configurator/environment/overcast-1k.hdr', texture => {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = texture;
  scene.environmentIntensity = .65;
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const controls = new OrbitControls(camera,canvas);
controls.target.copy(target);
controls.enableDamping = true;
controls.dampingFactor = .07;
controls.minDistance = .45;
controls.maxDistance = 36;
controls.maxPolarAngle = Math.PI*.49;
controls.update();

scene.add(new THREE.HemisphereLight('#ffffff','#9ba9a3',1.85));
const sun = new THREE.DirectionalLight('#fff4dc',2.8);
sun.position.set(-7,14,9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left = -17;
sun.shadow.camera.right = 17;
sun.shadow.camera.top = 17;
sun.shadow.camera.bottom = -17;
sun.shadow.camera.near = .5;
sun.shadow.camera.far = 48;
sun.shadow.radius=3;
sun.shadow.bias = -.0002;
sun.target.position.set(6,1,-2);
scene.add(sun);
scene.add(sun.target);
const fill = new THREE.DirectionalLight('#c7dfeb',.95);
fill.position.set(13,8,-8);
scene.add(fill);

const grid = new THREE.GridHelper(22,22,'#dce3dc','#e5eae4');
grid.position.y = -.14;
scene.add(grid);
grid.visible = false;

function addNature(){
  const ground=new THREE.Group(),upper=new THREE.Group();
  scene.add(ground,upper);
  const leafMats=['#356f40','#4c854b','#6c9658','#285d3d'].map(color=>new THREE.MeshStandardMaterial({color,roughness:.9}));
  const potMat=new THREE.MeshStandardMaterial({color:'#c9b8a1',roughness:.88});
  const stemMat=new THREE.MeshStandardMaterial({color:'#567041',roughness:.95});
  const flowerMat=new THREE.MeshStandardMaterial({color:'#efc7b3',roughness:.9});
  const leafGeo=new THREE.SphereGeometry(1,8,6);
  const ft=.3048;
  function plant(group,x,depth,base,height=1.4,flowers=false){
    const root=new THREE.Group();root.position.set(x*ft,base*ft,-depth*ft);group.add(root);
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.24,.18,.38,10),potMat);pot.position.y=.19;pot.castShadow=true;root.add(pot);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.04,height*ft,6),stemMat);stem.position.y=.38+height*ft/2;root.add(stem);
    for(let i=0;i<11;i++){
      const a=i*2.399,r=.16+(i%3)*.095;
      const leaf=new THREE.Mesh(leafGeo,leafMats[i%leafMats.length]);
      leaf.scale.set(.16+(i%2)*.03,.055,.31);leaf.rotation.y=a;leaf.rotation.z=.22;
      leaf.position.set(Math.cos(a)*r,.48+(i%5)*height*ft*.14,Math.sin(a)*r);
      leaf.castShadow=true;root.add(leaf);
      if(flowers&&i%3===0){const bloom=new THREE.Mesh(new THREE.SphereGeometry(.055,6,5),flowerMat);bloom.position.set(leaf.position.x*1.3,leaf.position.y+.055,leaf.position.z*1.3);root.add(bloom);}
    }
  }
  for(const [x,depth] of [[5.8,-2],[8,-2.4],[17,-2],[27,-2.1],[36,-2],[3,14],[31,14]])plant(ground,x,depth,0,1.6,x%2===0);
  for(const [x,depth] of [[2,2],[9,2],[17,9],[2,10]])plant(upper,x,depth,9.1,1.6,true);
  for(const [x,depth] of [[2,0],[8,0],[15,0],[18,10]]){
    const vine=new THREE.Group();vine.position.set(x*ft,12.0*ft,-depth*ft);upper.add(vine);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.75,5),stemMat);stem.position.y=-.38;vine.add(stem);
    for(let i=0;i<7;i++){
      const a=i*2.6,leaf=new THREE.Mesh(leafGeo,leafMats[(i+1)%4]);
      leaf.scale.set(.095,.038,.16);leaf.rotation.y=a;
      leaf.position.set(Math.cos(a)*.09,-.08-i*.095,Math.sin(a)*.09);vine.add(leaf);
    }
  }
  return {ground,upper};
}
nature=addNature();
const stairRails=createStairRailSystem(scene);

const views = {
  front: {position:[-7.8,8.7,10.8],target:[6.1,2.15,-1.65]},
  rear: {position:[19,8.1,-13],target:[6.1,2.15,-1.65]},
  terrace: {position:[-4.5,9.5,-8.6],target:[3.05,3.0,-1.65]},
  top: {position:[6.1,23,-1.65],target:[6.1,1.6,-1.65]},
  ground: {position:[6.1,17.5,6.1],target:[6.1,.8,-1.65]},
  upper: {position:[6.1,18.2,6.1],target:[6.1,3.4,-1.65]},
  'inside-ground': {position:[1.3,1.55,-.75],target:[4.6,1.45,-2.35]},
  'inside-upper': {position:[7.7,4.35,-1.45],target:[9.7,4.15,-2.4]}
};

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
resize();

function cameraTo(name, immediate=false) {
  currentView=name;
  if (name==='inside-ground') setLevel('ground',false);
  if (name==='inside-upper') setLevel('upper',false);
  if (['front','rear','terrace'].includes(name) && state.level!=='all') setLevel('all',false);
  const preset=views[name];
  const pos = new THREE.Vector3(...preset.position);
  const look = new THREE.Vector3(...preset.target);
  const inside=name.startsWith('inside-');
  if (!inside) pos.sub(look).multiplyScalar(Math.max(1.06,1.16 / camera.aspect)).add(look);
  controls.minDistance=inside ? .35 : 3;
  controls.maxDistance=inside?12:Math.max(36,pos.distanceTo(look)*1.3);
  controls.maxPolarAngle=inside?Math.PI*.82:Math.PI*.49;
  document.querySelectorAll('[data-view]').forEach(btn => btn.classList.toggle('active',btn.dataset.view === name));
  updateModel();
  if (immediate) { camera.position.copy(pos); controls.target.copy(look); controls.update(); return; }
  tween = {start:performance.now(),from:camera.position.clone(),to:pos,fromTarget:controls.target.clone(),toTarget:look};
}
let previousFrame=0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt=previousFrame?(now-previousFrame)/1000:1/60;
  previousFrame=now;
  if (tween) {
    const t = Math.min(1,(now-tween.start)/650);
    const eased = 1-Math.pow(1-t,3);
    camera.position.lerpVectors(tween.from,tween.to,eased);
    controls.target.lerpVectors(tween.fromTarget,tween.toTarget,eased);
    if (t===1) tween=null;
  }
  controls.update();
  openingSystem?.update(dt);
  furnitureSystem?.update(dt);
  environmentFX.update(now,window.innerWidth >= 760 && state.level === "all" && state.roof && currentView === "front");
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);

const furnitureNames = /^(kitchen_|living_|dining_|ground_bed(?:_|ding|side_)|ground_bedroom_corner_|upper_bed_|ground_wardrobe|upper_wardrobe|upper_lounge_|upper_media_screen|upper_media_console|ground_bath_sink|upper_bath_sink|ground_bath_toilet|upper_bath_toilet|terrace_chair|terrace_table)/;
function setLevel(level, moveCamera=true) {
  state.level=level;
  state.frontWalls=true;
  syncUI(); persist();
  if (moveCamera) cameraTo(level==='all'?'front':level);
}
function updateModel() {
  if (!model) return;
  model.traverse(obj => {
    if (!obj.isMesh) return;
    if (obj.userData.replacedOpening) {obj.visible=false;return;}
    const n = obj.name || '';
    if(n.startsWith('planter_')||n.startsWith('plant_leaf_')){obj.visible=false;return;}
    if(n.startsWith('stair_guard_post_')||n.startsWith('stair_handrail_')){obj.visible=false;return;}
    if(/^(?:kitchen_(?:rear|left)_(?:base|counter)|ground_wardrobe_|upper_wardrobe_|ground_bath_(?:sink|toilet)|upper_bath_(?:sink|toilet))/.test(n)){obj.visible=false;return;}
    if (n==='site_base') obj.material.color.set('#ffffff');
    const isRoof = n==='upper_roof' || n==='upper_roof_sheet_overhang' || n.startsWith('container_roof_rib_');
    const isFront = /^(ground_front_|upper_front_|container_rib_ground_front_|container_rib_upper_front_|front_window_|D03_front_bedroom_entry|D00_main)/.test(n);
    const isFurniture = furnitureNames.test(n);
    const isStair = /^stair_/.test(n);
    const bounds=obj.geometry.boundingBox;
    const groundCut=2.715; // 8.91 ft: just above the ground walls, below the upper slab.
    // Ground view removes the complete upper assembly, including its floor slab.
    // Upper view keeps the ground storey intact and removes only the top roof.
    const levelVisible=state.level==='ground'
      ? (n==='site_base' || (bounds.min.y<groundCut && bounds.max.y<2.74 && !isStair))
      : true;
    const upperRoofHidden=state.level!=='all';
    obj.visible = levelVisible && (!isRoof || (state.roof && !upperRoofHidden)) && (!isFront || state.frontWalls) && (!isFurniture || state.furniture) && (!isStair || state.stair);
    obj.scale.y=1;
    obj.position.y=0;
    const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const insideMaterial = Array.isArray(obj.material) ? obj.material[1] : null;
    if (material?.name === 'white_cladding') {
      material.map = exteriorMaps[state.exterior];
      material.color.set(palettes.exterior[state.exterior]);
      material.needsUpdate = true;
    }
    for (const painted of [material,insideMaterial]) if (painted?.name === 'interior_paint') {
      painted.map = paintMaps[state.paint] || paintMap;
      painted.color.set(palettes.paint[state.paint]);
      painted.needsUpdate = true;
    }
    if (material?.name === 'charcoal_steel') material.color.set(palettes.frame[state.frame]);
    if (n==='upper_roof' && material) {
      material.map=roofMaps[state.roofFinish];
      material.color.set(state.roofFinish==='steel'?palettes.frame[state.frame]:'#ffffff');
      material.needsUpdate=true;
    }
    if (material?.name === 'terrace_deck') {
      material.map = terraceMaps[state.flooring];
      material.color.set('#ffffff');
      material.needsUpdate = true;
    }
    if (material?.name === 'wood_look_tile' && floorMaps) {
      material.map = floorMaps[state.flooring];
      material.color.set('#ffffff');
      material.needsUpdate = true;
    }
  });
  openingSystem?.setVisibility(state.level,state.frontWalls);
  openingSystem?.setFrameColor(palettes.frame[state.frame]);
  const finish=key=>({
    wood:{color:'#ffffff',map:executiveOak},
    darkWpc:{color:'#ffffff',map:darkWpc},
    lightWpc:{color:'#ffffff',map:lightWpc},
    white:{color:'#f7f7f4',map:null},
    black:{color:'#252b2e',map:null},
    custom:{color:state[key==='doorFinish'?'doorColor':'windowColor'],map:null}
  })[state[key]];
  openingSystem?.setJoineryFinishes(finish('doorFinish'),finish('windowFinish'));
  furnitureSystem?.setVisibility(state.level,state.furniture);
  stairRails.setVisibility(state.level,state.stair);
  stairRails.setColor(palettes.frame[state.frame]);
  if(nature){nature.ground.visible=true;nature.upper.visible=state.level!=='ground';}
}
function syncUI() {
  document.querySelectorAll('.choice-row').forEach(row => {
    const value = state[row.dataset.group];
    row.querySelectorAll('button').forEach(btn => {
      const selected = btn.dataset.value === value;
      btn.classList.toggle('selected',selected);
      btn.setAttribute('aria-pressed',String(selected));
    });
  });
  document.querySelectorAll('[data-layer]').forEach(input => {
    input.checked = input.dataset.layer==='roof' ? (state.roof && state.level==='all') : state[input.dataset.layer];
    if (input.dataset.layer==='roof') input.disabled=state.level==='ground';
  });
  document.querySelectorAll('[data-level]').forEach(btn => {
    const selected=btn.dataset.level===state.level;
    btn.classList.toggle('active',selected);
    btn.setAttribute('aria-pressed',String(selected));
  });
  for(const key of ['doorColor','windowColor']){
    const input=document.querySelector(`[data-joinery-color="${key}"]`);
    if(input)input.value=state[key];
  }
  const shortcut=document.getElementById('roof-shortcut');
  const roofIsOff=!state.roof || state.level!=='all';
  const roofAction=state.level==='ground'?'Restore upper floor':roofIsOff?'Restore top roof':'Remove top roof';
  shortcut.innerHTML=`<span aria-hidden="true">⌂</span> ${roofAction}`;
  shortcut.setAttribute('aria-pressed',String(roofIsOff));
  updateModel();
}
function persist() { localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }

document.querySelectorAll('.choice-row button').forEach(btn => btn.addEventListener('click',() => {
  state[btn.closest('.choice-row').dataset.group] = btn.dataset.value;
  syncUI(); persist();
}));
document.querySelectorAll('[data-joinery-color]').forEach(input=>input.addEventListener('input',()=>{
  const key=input.dataset.joineryColor;
  state[key]=input.value;
  state[key==='doorColor'?'doorFinish':'windowFinish']='custom';
  syncUI();persist();
}));
document.querySelectorAll('[data-storage]').forEach(button=>button.addEventListener('click',()=>{
  furnitureSystem?.setKind(button.dataset.storage,button.dataset.action==='open');
}));
document.querySelectorAll('[data-layer]').forEach(input => input.addEventListener('change',() => {
  if(input.dataset.layer==='roof' && state.level==='upper' && input.checked) {
    state.level='all';state.roof=true;syncUI();persist();cameraTo('front');return;
  }
  state[input.dataset.layer] = input.checked;
  syncUI(); persist();
}));
document.querySelectorAll('[data-level]').forEach(btn => btn.addEventListener('click',() => setLevel(btn.dataset.level)));
document.getElementById('roof-shortcut').addEventListener('click',() => {
  if (state.level!=='all') { state.level='all';state.roof=true;state.frontWalls=true;syncUI();persist();cameraTo('front'); }
  else { state.roof=!state.roof;syncUI();persist(); }
});
document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click',() => cameraTo(btn.dataset.view)));
document.getElementById('reset-view').addEventListener('click',() => cameraTo('front'));
document.getElementById('reset-config').addEventListener('click',() => { state={...defaults,openings:{}};openingSystem?.setStates({});furnitureSystem?.close();syncUI();persist();cameraTo('front'); });
syncUI();

function downloadBlob(blob,filename) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
document.getElementById('save-config').addEventListener('click',() => {
  const data={project:'Grid & Logic 40 x 12 ft two-storey home',revision:'2026-12-12 client finish choices',dimensions:{ground_ft:[40,12],upper_enclosed_ft:[20,12],upper_open_terrace_ft:[20,12],upper_sheet_overhang_ft:2},selections:{...state},note:'Visual concept only. Structural design and dimensions require final approval.'};
  downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'grid-logic-home-configuration.json');
});
document.getElementById('save-image').addEventListener('click',() => {
  renderer.render(scene,camera);
  canvas.toBlob(blob => { if(blob)downloadBlob(blob,'grid-logic-home-view.png'); },'image/png');
});

const help = document.getElementById('help-dialog');
document.getElementById('help-button').addEventListener('click',() => help.showModal());
document.getElementById('close-help').addEventListener('click',() => help.close());
document.getElementById('help-done').addEventListener('click',() => help.close());
help.addEventListener('click',e => { if(e.target===help)help.close(); });

function texture(kind) {
  const surface=document.createElement('canvas');surface.width=256;surface.height=256;
  const ctx=surface.getContext('2d');
  ctx.fillStyle='#f8f8f6';ctx.fillRect(0,0,256,256);
  if (kind==='cladding') {
    for(let x=0;x<256;x+=24) {
      ctx.fillStyle='#e6e7e4';ctx.fillRect(x+1,0,3,256);
      ctx.fillStyle='#ffffff';ctx.fillRect(x+5,0,11,256);
      ctx.fillStyle='#d6dad9';ctx.fillRect(x+19,0,2,256);
    }
  } else if (kind==='corten'||kind==='black'||kind==='darkWood') {
    const dark=kind==='black',wood=kind==='darkWood';
    ctx.fillStyle=dark?'#262829':wood?'#3b261c':'#9b4924';ctx.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=24) {
      ctx.fillStyle=dark?'#202223':wood?'#2c1b15':'#713318';ctx.fillRect(x,0,4,256);
      ctx.fillStyle=dark?'#383c3e':wood?'#5a3927':'#c07038';ctx.fillRect(x+5,0,12,256);
      ctx.fillStyle=dark?'#181b1d':wood?'#211612':'#8f3d1b';ctx.fillRect(x+19,0,3,256);
      for(let y=0;y<256;y+=7) {
        const grain=(x*31+y*17)%11;
        ctx.fillStyle=dark?'rgba(255,255,255,.035)':wood?'rgba(185,112,62,.12)':'rgba(57,24,11,.18)';
        ctx.fillRect(x+6+grain,y,wood?1:2,wood?21:11);
      }
    }
  } else if (kind==='paint') {
    ctx.fillStyle='#f6f6f3';ctx.fillRect(0,0,256,256);
    for(let i=0;i<400;i++){const x=(i*71)%256,y=(i*131)%256;ctx.fillStyle=i%2?'#ecece8':'#ffffff';ctx.fillRect(x,y,1,1);}
  } else if (kind==='floor'||kind==='walnut') {
    const walnut=kind==='walnut';
    ctx.fillStyle=walnut?'#68422c':'#c99e68';ctx.fillRect(0,0,256,256);
    for(let y=0;y<256;y+=34){
      ctx.fillStyle=walnut?'#805338':'#dbb27b';ctx.fillRect(0,y,256,30);
      ctx.fillStyle=walnut?'#382518':'#9f7951';ctx.fillRect(0,y+31,256,2);
      ctx.fillStyle='rgba(40,25,14,.16)';
      for(let k=0;k<4;k++)ctx.fillRect((y*7+k*61)%256,y+5+k*5,65,1);
      const seam=(y*37)%180+25;ctx.fillRect(seam,y,2,31);
    }
  } else if (kind==='deckWood'||kind==='deckWalnut') {
    const walnut=kind==='deckWalnut';
    ctx.fillStyle=walnut?'#553722':'#ad865b';ctx.fillRect(0,0,256,256);
    ctx.save();ctx.translate(128,128);ctx.rotate(-Math.PI/4);
    for(let x=-384;x<384;x+=27){
      ctx.fillStyle=walnut?((x/27)%2?'#68442b':'#765034'):((x/27)%2?'#c09a68':'#d1ad77');
      ctx.fillRect(x,-384,25,768);
      ctx.fillStyle=walnut?'#352317':'#806246';ctx.fillRect(x+25,-384,2,768);
      ctx.fillStyle='rgba(57,34,18,.18)';
      for(let y=-384;y<384;y+=83){ctx.fillRect(x+4,y+(x%4)*13,17,1);ctx.fillRect(x+8,y+31,12,1);}
    }
    ctx.restore();
  } else if (kind==='deck'||kind==='timber') {
    const vertical=kind==='timber';
    const step=kind==='deck'?43:38;
    ctx.fillStyle='#f5f0e9';ctx.fillRect(0,0,256,256);
    for(let n=0;n<256;n+=step) {
      ctx.fillStyle='#d3c8b9';ctx.fillRect(vertical?n:0,vertical?0:n,vertical?2:256,vertical?256:2);
      ctx.fillStyle='#fffdf8';ctx.fillRect(vertical?n+3:0,vertical?0:n+3,vertical?1:256,vertical?256:1);
      for(let k=0;k<5;k++) {
        const offset=(n*37+k*43)%240;
        ctx.fillStyle='rgba(124,95,66,.055)';
        if(vertical) ctx.fillRect(n+7+k*4,offset,1,13);
        else ctx.fillRect(offset,n+8+k*7,26,1);
      }
    }
  } else if(kind==='concrete') {
    ctx.fillStyle='#b7b9b5';ctx.fillRect(0,0,256,256);
    for(let i=0;i<650;i++) {const x=(i*71)%256,y=(i*131)%256;ctx.fillStyle=i%3?'#aeb2ad':'#c5c7c3';ctx.fillRect(x,y,2,2);}
  } else if(kind==='tile') {
    ctx.fillStyle='#f6f8f7';ctx.fillRect(0,0,256,256);
    ctx.strokeStyle='#d5dbda';ctx.lineWidth=2;
    for(let i=0;i<=256;i+=64){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}
  } else if(kind==='ground') {
    ctx.fillStyle='#deddd7';ctx.fillRect(0,0,256,256);
    for(let i=0;i<2400;i++){
      const x=(i*71)%256,y=(i*131)%256;
      ctx.fillStyle=i%3===0?'rgba(33,76,31,.28)':'rgba(166,192,104,.24)';
      ctx.fillRect(x,y,1,2);
    }
  }
  const map=new THREE.CanvasTexture(surface);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}
floorMaps={wood:texture('floor'),walnut:texture('walnut'),stone:texture('tile'),concrete:texture('concrete')};
terraceMaps={wood:texture('deckWood'),walnut:texture('deckWalnut'),stone:floorMaps.stone,concrete:floorMaps.concrete};
const claddingMap=texture('cladding');
exteriorMaps={white:claddingMap,sand:claddingMap,graphite:claddingMap,corten:texture('corten'),black:texture('black'),darkWood:texture('darkWood')};
paintMap=texture('paint');
function photoTexture(file,repeat=.25){
    const map=new THREE.TextureLoader().load(`/zaka/assets/${file}`,()=>updateModel());
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(repeat,repeat);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}
const darkWpc=photoTexture('wpc-1039-dark.png');
const lightWpc=photoTexture('wpc-1037-light.png');
const warmStone=photoTexture('warm-stone-floor.png',.5);
const executiveOak=photoTexture('floor-1614-oak.png',.4);
exteriorMaps.darkWpc=darkWpc;
exteriorMaps.lightWpc=lightWpc;
floorMaps.stone=warmStone;
floorMaps.wood=executiveOak;
terraceMaps.stone=warmStone;
paintMaps={lightWood:lightWpc,warmWhite:paintMap,cream:paintMap,sage:paintMap,clay:paintMap,charcoal:paintMap};
roofMaps={darkWpc,lightWpc,steel:null};
const maps={white_cladding:claddingMap,interior_timber:texture('timber'),wood_look_tile:floorMaps.wood,wet_tile:texture('tile'),terrace_deck:terraceMaps.wood,ground:texture('ground')};
function addWorldUV(geometry) {
  const position=geometry.getAttribute('position');
  const normal=geometry.getAttribute('normal');
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
    let u,v;
    if(ny>=nx && ny>=nz){u=x*2;v=z*2;}
    else if(nx>=nz){u=z*2.6;v=y*1.3;}
    else {u=x*2.6;v=y*1.3;}
    uv[2*i]=u;uv[2*i+1]=v;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}
function paintInsideFace(obj) {
  const match=/^(?:ground|upper)_(front|rear|left|right|terrace_side)_/.exec(obj.name);
  if (!match) return;
  const axis=match[1]==='front'||match[1]==='rear'?'z':'x';
  const position=obj.geometry.getAttribute('position');
  const bounds=obj.geometry.boundingBox;
  const insidePlane=match[1]==='front' ? bounds.min.z :
    match[1]==='rear' ? bounds.max.z :
    (match[1]==='left'||match[1]==='terrace_side') ? bounds.max.x : bounds.min.x;
  const count=position.count;
  let start=0,previous=-1;
  obj.geometry.clearGroups();
  for(let i=0;i<count;i+=3){
    const center=axis==='x' ?
      (position.getX(i)+position.getX(i+1)+position.getX(i+2))/3 :
      (position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3;
    const materialIndex=Math.abs(center-insidePlane)<.001?1:0;
    if(previous!==-1 && materialIndex!==previous){obj.geometry.addGroup(start,i-start,previous);start=i;}
    previous=materialIndex;
  }
  obj.geometry.addGroup(start,count-start,previous);
  const inside=obj.material.clone();
  inside.name='interior_paint';
  obj.material=[obj.material,inside];
}

try {
  new GLTFLoader().load('/zaka/assets/home-40x12-concept.glb',gltf => {
    model=gltf.scene;
    model.traverse(obj => {
      if (!obj.isMesh) return;
      if (/^(ground_living_bedroom_|ground_bedroom_service_|upper_bedroom_service_|ground_media_wall)/.test(obj.name)) {
        obj.material=obj.material.clone();
        obj.material.name='interior_paint';
      }
      if(obj.name==='upper_roof')obj.material=obj.material.clone();
      obj.geometry=obj.geometry.toNonIndexed();
      // The GLB stores world coordinates. Turn the bed against the solid service
      // partition, leaving the front glazing and the rear bathroom route clear.
      const ft = .3048;
      if (/^ground_bed(?:_|ding|side_)/.test(obj.name)) {
        const g = obj.geometry;
        if (obj.name.startsWith('ground_bedside_')) {
          const left = obj.name.endsWith('left');
          g.translate(-(left ? 27.55 : 34.25)*ft,0,0);
          g.scale(.72/(left ? 1.7 : 1.3),1,1);
          g.translate((left ? 28.13 : 33.87)*ft,0,0);
        }
        g.translate(-31*ft,0,0).rotateY(Math.PI/2).translate(34.82*ft,0,-3.5*ft);
      }
      if (obj.name.startsWith('upper_lounge_')) obj.geometry.translate(.5*ft,0,0);
      if (obj.name === 'living_rug') obj.geometry.translate(.45*ft,0,0);
      obj.geometry.computeVertexNormals();
      obj.geometry.computeBoundingBox();
      addWorldUV(obj.geometry);
      paintInsideFace(obj);
      obj.castShadow=obj.material?.name!=='glass' && obj.material?.name!=='ground';
      obj.receiveShadow=true;
      if(maps[obj.material?.name]) {obj.material.map=maps[obj.material.name];obj.material.needsUpdate=true;}
      if (obj.material?.name==='glass') { obj.material.transparent=true;obj.material.opacity=.56;obj.material.depthWrite=false; }
      for(const material of Array.isArray(obj.material)?obj.material:[obj.material]) material.side=THREE.DoubleSide;
    });
    scene.add(model);
    furnitureSystem=createFurnitureSystem(scene);
    openingSystem=createOpeningSystem({model,scene,canvas,camera,initialStates:state.openings,onFurnitureClick:ray=>furnitureSystem.hit(ray),onChange:next=>{state.openings=next;persist();}});
    updateModel();
    gradeMaterials(scene);
    loading.hidden=true;
    cameraTo(state.level==='ground'?'ground':state.level==='upper'?'upper':'front',true);
  },undefined,err => { console.error(err);loading.hidden=true;error.hidden=false; });
} catch(err) { console.error(err);loading.hidden=true;error.hidden=false; }

import * as THREE from 'three';

const FT=.3048;
const specs=[
  {id:'D00',label:'Main entrance',kind:'door',floor:'ground',plane:'y',wall:0,a:1,b:4,base:0,top:7.2,finish:'wood',swing:-76,original:'D00_main_timber_leaf',front:true,fixedFrame:true},
  {id:'D01',label:'Ground bedroom inside door',kind:'door',floor:'ground',plane:'x',wall:20,a:1,b:4,base:0,top:7.1,finish:'wood',swing:-78,fixedFrame:true},
  {id:'D02',label:'Terrace entry to upper room',kind:'door',floor:'upper',plane:'x',wall:20,a:3,b:6,base:9.1,top:16.3,finish:'wood',swing:78,original:'D02_aluminium_terrace_bedroom_door',fixedFrame:true},
  {id:'D03',label:'Ground bedroom outside door',kind:'door',floor:'ground',plane:'y',wall:0,a:21,b:24,base:0,top:7.2,finish:'wood',swing:-76,original:'D03_front_bedroom_entry',front:true,fixedFrame:true},
  {id:'B01',label:'Ground bathroom',kind:'door',floor:'ground',plane:'y',wall:7,a:36,b:38,base:0,top:7,finish:'wood',swing:-72,fixedFrame:true},
  {id:'B02',label:'Upper bathroom',kind:'door',floor:'upper',plane:'y',wall:7,a:36,b:38,base:9.1,top:16.1,finish:'wood',swing:-72,fixedFrame:true},
  {id:'W01',label:'Front living',kind:'window',floor:'ground',plane:'y',wall:0,a:10,b:18,base:1.6,top:6.6,original:'front_window_10',front:true},
  {id:'W02',label:'Front bedroom',kind:'window',floor:'ground',plane:'y',wall:0,a:24,b:32,base:1.6,top:6.6,original:'front_window_24',front:true},
  {id:'W03',label:'Kitchen end',kind:'window',floor:'ground',plane:'x',wall:0,a:7,b:11,base:3.1,top:6.1,original:'W03_kitchen_end'},
  {id:'W05',label:'Rear bedroom',kind:'window',floor:'ground',plane:'y',wall:12,a:23,b:31,base:1.6,top:6.6,original:'rear_window_23'},
  {id:'W09',label:'Ground washroom 30 x 18 in',kind:'window',floor:'ground',plane:'y',wall:0,a:36,b:38.5,base:4.0,top:5.5,original:'front_window_36',front:true},
  {id:'W06',label:'Upper room 5 x 5 ft',kind:'window',floor:'upper',plane:'y',wall:0,a:22,b:27,base:10.6,top:15.6,original:'upper_front_lounge_window',front:true},
  {id:'W07',label:'Upper washroom 30 x 18 in',kind:'window',floor:'upper',plane:'y',wall:0,a:36,b:38.5,base:13.0,top:14.5,original:'upper_front_bath_window',front:true},
  {id:'W08',label:'Terrace-side 5 x 5 ft',kind:'window',floor:'upper',plane:'x',wall:20,a:7,b:12,base:10.6,top:15.6,original:'upper_shade_side_window'}
];

const metal=new THREE.MeshStandardMaterial({color:'#202c2e',metalness:.6,roughness:.29,side:THREE.DoubleSide});
const grain=document.createElement('canvas');grain.width=64;grain.height=256;
const brush=grain.getContext('2d');brush.fillStyle='#a8754e';brush.fillRect(0,0,64,256);
for(let i=0;i<44;i++){const x=(i*37)%64;brush.fillStyle=i%3===0?'#885a3c':'#bd8b60';brush.fillRect(x,0,i%5===0?2:1,256);}
const woodMap=new THREE.CanvasTexture(grain);woodMap.colorSpace=THREE.SRGBColorSpace;
const mainWoodMap=new THREE.TextureLoader().load('/zaka/assets/floor-1614-oak.png');
mainWoodMap.colorSpace=THREE.SRGBColorSpace;
const timber=new THREE.MeshStandardMaterial({color:'#ffffff',map:mainWoodMap,metalness:.03,roughness:.58,side:THREE.DoubleSide});
const joinery=new THREE.MeshStandardMaterial({color:'#e5b98e',map:woodMap,metalness:.02,roughness:.56,side:THREE.DoubleSide});
const doorJoinery=joinery.clone();
const glass=new THREE.MeshPhysicalMaterial({color:'#eef8f5',metalness:0,roughness:.07,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide});
const pickMaterial=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});

function piece(parent,name,w,h,d,px,py,pz,material,clickable,id,interactive){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.name=name;mesh.position.set(px,py,pz);mesh.castShadow=material!==glass;mesh.receiveShadow=true;
  if(clickable){mesh.userData.openingId=id;interactive.push(mesh);}
  parent.add(mesh);return mesh;
}

function addLeaf(root,spec,start,end,hingeAtStart,interactive){
  const interactiveStart=interactive.length;
  const horizontal=spec.plane==='y';
  const pivot=new THREE.Group();pivot.name=`${spec.id}_${hingeAtStart?'left':'right'}_hinge`;
  const width=(end-start)*FT;
  const height=(spec.top-spec.base)*FT-.035;
  const inset=.035;
  const dir=horizontal ? (hingeAtStart?1:-1) : (hingeAtStart?-1:1);
  const lineCenter=dir*width/2;
  if(horizontal) pivot.position.set((hingeAtStart?start:end)*FT,spec.base*FT,-spec.wall*FT);
  else pivot.position.set(spec.wall*FT,spec.base*FT,-(hingeAtStart?start:end)*FT);
  root.add(pivot);
  const plank=spec.finish==='wood';
  if(horizontal){
    piece(pivot,`${spec.id}_panel`,width-inset,height,plank?.07:.025,lineCenter,height/2,0,plank?(spec.id==='D00'?timber:doorJoinery):glass,true,spec.id,interactive);
    if(!plank){
      piece(pivot,`${spec.id}_double_glass_inner`,width-inset,height,.012,lineCenter,height/2,.025,glass,false,spec.id,interactive);
      for(const y of [.035,height-.035]) piece(pivot,`${spec.id}_sash_rail`,width,.07,.075,lineCenter,y,0,joinery,true,spec.id,interactive);
      for(const x of [0,dir*width]) piece(pivot,`${spec.id}_sash_stile`,.07,height,.075,x,height/2,0,joinery,true,spec.id,interactive);
      for(let i=1;i<4;i++)piece(pivot,`${spec.id}_jorgen_bar_${i}`,width-.08,.018,.085,lineCenter,height*i/4,0,joinery,true,spec.id,interactive);
      piece(pivot,`${spec.id}_jorgen_center_bar`,.018,height-.08,.085,lineCenter,height/2,0,joinery,true,spec.id,interactive);
    } else {
      for(let i=1;i<4;i++)piece(pivot,`${spec.id}_plank_seam_${i}`,.012,height-.12,.074,dir*width*i/4,height/2,0,metal,false,spec.id,interactive);
    }
    if(spec.kind==='door')piece(pivot,`${spec.id}_handle`,.055,.18,.17,dir*(width-.18),height*.53,.055,metal,true,spec.id,interactive);
  }else{
    piece(pivot,`${spec.id}_panel`,plank?.07:.025,height,width-inset,0,height/2,lineCenter,plank?(spec.id==='D00'?timber:doorJoinery):glass,true,spec.id,interactive);
    if(!plank){
      piece(pivot,`${spec.id}_double_glass_inner`,.012,height,width-inset,.025,height/2,lineCenter,glass,false,spec.id,interactive);
      for(const y of [.035,height-.035]) piece(pivot,`${spec.id}_sash_rail`,.075,.07,width,0,y,lineCenter,joinery,true,spec.id,interactive);
      for(const z of [0,dir*width]) piece(pivot,`${spec.id}_sash_stile`,.075,height,.07,0,height/2,z,joinery,true,spec.id,interactive);
      for(let i=1;i<4;i++)piece(pivot,`${spec.id}_jorgen_bar_${i}`,.085,.018,width-.08,0,height*i/4,lineCenter,joinery,true,spec.id,interactive);
      piece(pivot,`${spec.id}_jorgen_center_bar`,.085,height-.08,.018,0,height/2,lineCenter,joinery,true,spec.id,interactive);
    } else {
      for(let i=1;i<4;i++)piece(pivot,`${spec.id}_plank_seam_${i}`,.074,height-.12,.012,0,height/2,dir*width*i/4,metal,false,spec.id,interactive);
    }
    if(spec.kind==='door')piece(pivot,`${spec.id}_handle`,.16,.18,.055,.055,height*.53,dir*(width-.18),metal,true,spec.id,interactive);
  }
  if(spec.kind==='window' && hingeAtStart){
    if(horizontal)pivot.position.z-=.04;
    else pivot.position.x+=.04;
  }
  const side=hingeAtStart?'left':'right';
  for(const mesh of interactive.slice(interactiveStart))mesh.userData.openingSide=side;
  const angle=spec.kind==='window'?0:THREE.MathUtils.degToRad(Math.abs(spec.swing)*Math.sign(spec.swing||1));
  return {pivot,side,angle,current:0,baseX:pivot.position.x,baseZ:pivot.position.z,slide:spec.kind==='window'?(end-start)*FT*(hingeAtStart?.92:-.92):0};
}

function addFixedFrame(root,spec){
  const a=spec.a*FT,b=spec.b*FT,base=spec.base*FT,top=spec.top*FT,t=.075;
  const trim=spec.id==='D00'?timber:spec.kind==='door'?doorJoinery:joinery;
  if(spec.plane==='y'){
    const z=-spec.wall*FT;
    for(const x of [a,b])piece(root,`${spec.id}_fixed_jamb`,t,top-base,.12,x,(base+top)/2,z,trim,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_head`,b-a,t,.12,(a+b)/2,top,z,trim,false,spec.id,[]);
    if(spec.kind==='window')piece(root,`${spec.id}_fixed_sill`,b-a,t,.12,(a+b)/2,base,z,joinery,false,spec.id,[]);
  }else{
    const x=spec.wall*FT;
    for(const z of [-a,-b])piece(root,`${spec.id}_fixed_jamb`,.12,top-base,t,x,(base+top)/2,z,trim,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_head`,.12,t,b-a,x,top,-(a+b)/2,trim,false,spec.id,[]);
    if(spec.kind==='window')piece(root,`${spec.id}_fixed_sill`,.12,t,b-a,x,base,-(a+b)/2,joinery,false,spec.id,[]);
  }
}

function addFixedMiddlePane(root,spec,start,end){
  const width=(end-start)*FT,height=(spec.top-spec.base)*FT;
  const mid=(start+end)*FT/2,vertical=(spec.base+spec.top)*FT/2;
  if(spec.plane==='y'){
    const z=-spec.wall*FT;
    piece(root,`${spec.id}_fixed_center_double_glass_outer`,width-.025,height-.04,.012,mid,vertical,z-.018,glass,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_center_double_glass_inner`,width-.025,height-.04,.012,mid,vertical,z+.018,glass,false,spec.id,[]);
    for(const side of [start,end])piece(root,`${spec.id}_fixed_center_stile`,.065,height,.08,side*FT,vertical,z,joinery,false,spec.id,[]);
    for(let i=1;i<4;i++)piece(root,`${spec.id}_fixed_center_jorgen_bar_${i}`,width-.04,.018,.09,mid,spec.base*FT+height*i/4,z,joinery,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_center_vertical_bar`,.018,height-.08,.09,mid,vertical,z,joinery,false,spec.id,[]);
  }else{
    const x=spec.wall*FT,z=-mid;
    piece(root,`${spec.id}_fixed_center_double_glass_outer`,.012,height,width-.025,x-.018,vertical,z,glass,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_center_double_glass_inner`,.012,height,width-.025,x+.018,vertical,z,glass,false,spec.id,[]);
    for(const side of [start,end])piece(root,`${spec.id}_fixed_center_stile`,.08,height,.065,x,vertical,-side*FT,joinery,false,spec.id,[]);
    for(let i=1;i<4;i++)piece(root,`${spec.id}_fixed_center_jorgen_bar_${i}`,.09,.018,width-.04,x,spec.base*FT+height*i/4,z,joinery,false,spec.id,[]);
    piece(root,`${spec.id}_fixed_center_vertical_bar`,.09,height-.08,.018,x,vertical,z,joinery,false,spec.id,[]);
  }
}

export function createOpeningSystem({model,scene,canvas,camera,initialStates,onChange,onFurnitureClick}){
  const states={};for(const spec of specs){const saved=initialStates?.[spec.id];states[spec.id]=spec.kind==='window'?(saved==='left'||saved==='right'?saved:saved?'left':false):Boolean(saved);}
  const items=[];const interactive=[];
  const originalByPrefix=specs.filter(s=>s.original);
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    if(obj.name==='D00_main_timber_leaf'){obj.visible=false;obj.userData.replacedOpening=true;return;}
    for(const spec of originalByPrefix){
      if(obj.name.startsWith(spec.original+'_')){
        obj.visible=false;obj.userData.replacedOpening=true;break;
      }
    }
  });
  for(const spec of specs){
    const root=new THREE.Group();root.name=`opening_${spec.id}`;
    scene.add(root);
    if(spec.fixedFrame||spec.kind==='window')addFixedFrame(root,spec);
    const leaves=[];
    if(spec.kind==='window'){
      if(spec.b-spec.a>=7.5){
        const third=(spec.b-spec.a)/3;
        leaves.push(addLeaf(root,spec,spec.a+.08,spec.a+third-.035,true,interactive));
        addFixedMiddlePane(root,spec,spec.a+third,spec.b-third);
        leaves.push(addLeaf(root,spec,spec.b-third+.035,spec.b-.08,false,interactive));
      }else{
        const mid=(spec.a+spec.b)/2;
        leaves.push(addLeaf(root,spec,spec.a+.08,mid-.035,true,interactive));
        leaves.push(addLeaf(root,spec,mid+.035,spec.b-.08,false,interactive));
      }
    }else leaves.push(addLeaf(root,spec,spec.a+.07,spec.b-.07,true,interactive));
    const w=(spec.b-spec.a)*FT,h=(spec.top-spec.base)*FT;
    let picker;
    if(spec.plane==='y')picker=piece(root,`${spec.id}_hit`,w,h,.045,(spec.a+spec.b)*FT/2,(spec.base+spec.top)*FT/2,-spec.wall*FT,pickMaterial,spec.kind==='door',spec.id,interactive);
    else picker=piece(root,`${spec.id}_hit`,.045,h,w,spec.wall*FT,(spec.base+spec.top)*FT/2,-(spec.a+spec.b)*FT/2,pickMaterial,spec.kind==='door',spec.id,interactive);
    picker.castShadow=false;picker.receiveShadow=false;
    items.push({...spec,root,leaves});
  }

  const list=document.getElementById('opening-list');
  for(const [kind,title] of [['door','Doors'],['window','Windows']]){
    const details=document.createElement('details');details.open=kind==='door';
    const summary=document.createElement('summary');summary.textContent=kind==='window'?'Sliding windows':title;
    const count=document.createElement('small');count.textContent=`${specs.filter(s=>s.kind===kind).length} OPENINGS`;
    summary.append(count);details.append(summary);
    for(const spec of specs.filter(s=>s.kind===kind)){
      const button=document.createElement('button');button.type='button';button.className='opening-row';button.dataset.opening=spec.id;
      button.setAttribute('aria-label',`${spec.label} ${kind}`);
      const code=document.createElement('span');code.className='opening-id';code.textContent=spec.id;
      const name=document.createElement('span');name.className='opening-name';name.textContent=spec.label;
      const floor=document.createElement('span');floor.className='opening-floor';floor.textContent=spec.floor==='ground'?'G/F':'U/F';
      const status=document.createElement('span');status.className='opening-state';
      button.append(code,name,floor,status);button.addEventListener('click',()=>toggle(spec.id));details.append(button);
    }
    list.append(details);
  }
  function sync(){
    list.querySelectorAll('[data-opening]').forEach(button=>{
      const open=states[button.dataset.opening];button.setAttribute('aria-pressed',String(Boolean(open)));
      button.querySelector('.opening-state').textContent=open?(open==='left'?'LEFT OPEN':open==='right'?'RIGHT OPEN':'OPEN'):'CLOSED';
    });
  }
  function commit(){sync();onChange({...states});}
  function toggle(id,side='left'){const item=items.find(x=>x.id===id);states[id]=item.kind==='window'?(states[id]===side?false:side):!states[id];commit();}
  function setKind(kind,open){for(const item of items)if(item.kind===kind)states[item.id]=item.kind==='window'?(open?'left':false):open;commit();}
  function setStates(next){for(const item of items){const value=next?.[item.id];states[item.id]=item.kind==='window'?(value==='left'||value==='right'?value:value?'left':false):Boolean(value);}commit();}
  document.querySelector('[data-open-all="doors"]').addEventListener('click',()=>setKind('door',true));
  document.querySelector('[data-open-all="windows"]').addEventListener('click',()=>setKind('window',true));
  document.querySelector('[data-close-all]').addEventListener('click',()=>{for(const item of items)states[item.id]=false;commit();});
  sync();

  let down=null;
  const raycaster=new THREE.Raycaster();const point=new THREE.Vector2();
  canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerup',e=>{
    if(!down || Math.hypot(e.clientX-down.x,e.clientY-down.y)>9){down=null;return;}
    down=null;
    const rect=canvas.getBoundingClientRect();
    point.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(point,camera);
    if(onFurnitureClick?.(raycaster))return;
    const visible=interactive.filter(mesh=>mesh.parent?.visible!==false && mesh.parent?.parent?.visible!==false);
    const hit=raycaster.intersectObjects(visible,false)[0];
    if(hit?.object.userData.openingId){
      const id=hit.object.userData.openingId;
      const item=items.find(x=>x.id===id);
      const along=item.plane==='y'?hit.point.x/FT:-hit.point.z/FT;
      const side=along<(item.a+item.b)/2?'left':'right';
      toggle(id,side);
    }else if(items.some(item=>item.kind==='window'&&states[item.id])){
      for(const item of items)if(item.kind==='window')states[item.id]=false;
      commit();
    }
  });
  return {
    update(dt){const alpha=1-Math.exp(-Math.min(dt,.1)*9);for(const item of items)for(const leaf of item.leaves){const goal=item.kind==='window'?(states[item.id]===leaf.side?leaf.slide:0):(states[item.id]?leaf.angle:0);leaf.current+=(goal-leaf.current)*alpha;if(item.kind==='window'){leaf.pivot.rotation.y=0;leaf.pivot.position.x=leaf.baseX+(item.plane==='y'?leaf.current:0);leaf.pivot.position.z=leaf.baseZ-(item.plane==='x'?leaf.current:0);}else leaf.pivot.rotation.y=leaf.current;}},
    setVisibility(level,frontWalls){for(const item of items)item.root.visible=(level!=='ground'||item.floor==='ground')&&(frontWalls||!item.front);},
    setFrameColor(color){metal.color.set(color);},
    setJoineryFinishes(door,window){
      const apply=(material,finish)=>{
        material.color.set(finish.color);
        material.map=finish.map==='wood'?woodMap:finish.map;
        material.needsUpdate=true;
      };
      apply(timber,{color:'#ffffff',map:mainWoodMap});apply(doorJoinery,door);apply(joinery,window);
    },
    setStates,
    getStates(){return {...states};},
    debugSummary(){return items.map(item=>({id:item.id,visible:item.root.visible,open:states[item.id]}));}
  };
}

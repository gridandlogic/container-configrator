import * as THREE from 'three';

const FT = .3048;
const wood = new THREE.MeshStandardMaterial({color:'#b9956d',roughness:.68});
const doorWood = new THREE.MeshStandardMaterial({color:'#cfb18a',roughness:.55});
const counter = new THREE.MeshStandardMaterial({color:'#e3ded1',roughness:.4});
const ceramic = new THREE.MeshStandardMaterial({color:'#f7f8f5',roughness:.22});
const chrome = new THREE.MeshStandardMaterial({color:'#aab7ba',metalness:.78,roughness:.2});
const glass = new THREE.MeshPhysicalMaterial({color:'#d7f1ef',transparent:true,opacity:.24,roughness:.06,depthWrite:false,side:THREE.DoubleSide});
const dark = new THREE.MeshStandardMaterial({color:'#282e30',roughness:.4});
const clickSurface = new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});

function box(group,name,x0,d0,h0,x1,d1,h1,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry((x1-x0)*FT,(h1-h0)*FT,(d1-d0)*FT),material);
  mesh.name=name;
  mesh.position.set((x0+x1)*FT/2,(h0+h1)*FT/2,-(d0+d1)*FT/2);
  mesh.castShadow=material!==glass;mesh.receiveShadow=true;group.add(mesh);
  return mesh;
}
function cylinder(group,name,x,d,h,radius,height,material,segments=24){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius*FT,radius*FT,height*FT,segments),material);
  mesh.name=name;mesh.position.set(x*FT,(h+height/2)*FT,-d*FT);
  mesh.castShadow=material!==glass;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function ellipse(group,name,x,d,h,rX,rD,height,material){
  const mesh=cylinder(group,name,x,d,h,1,height,material,32);
  // Cylinder's radial axes are X and Z; retain its authored Y height.
  mesh.scale.set(rX,1,rD);
  return mesh;
}

export function createFurnitureSystem(scene){
  const ground=new THREE.Group(),upper=new THREE.Group();
  ground.name='interactive_ground_furniture';upper.name='interactive_upper_furniture';
  scene.add(ground,upper);
  const doors=[];const clickTargets=[];

  function hinged(group,id,x,d,h,width,height,axis='x',side=1){
    const pivot=new THREE.Group();pivot.position.set(x*FT,h*FT,-d*FT);pivot.name=id;group.add(pivot);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(axis==='x'?width*FT:.075*FT,height*FT,axis==='x'?.075*FT:width*FT),doorWood);
    panel.position.set(axis==='x'?side*width*FT/2:0,height*FT/2,axis==='x'?0:-side*width*FT/2);
    panel.castShadow=true;panel.receiveShadow=true;panel.userData.cabinetId=id;pivot.add(panel);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(.055*FT,.55*FT,.10*FT),chrome);
    if(axis==='x')handle.position.set(side*(width/2-.16)*FT,0,.10*FT);
    else {handle.rotation.y=Math.PI/2;handle.position.set(-.10*FT,0,-side*(width/2-.16)*FT);}
    panel.add(handle);handle.userData.cabinetId=id;
    // This stays in the closed position, so a second click there closes an open door.
    const closedTarget=new THREE.Mesh(new THREE.BoxGeometry(axis==='x'?width*FT:.10*FT,height*FT,axis==='x'?.10*FT:width*FT),clickSurface);
    closedTarget.name=`${id}_closed_target`;
    closedTarget.position.set((x+(axis==='x'?side*width/2:0))*FT,(h+height/2)*FT,-(d+(axis==='z'?side*width/2:0))*FT);
    closedTarget.userData.cabinetId=id;
    group.add(closedTarget);
    clickTargets.push({mesh:panel,group},{mesh:handle,group},{mesh:closedTarget,group});
    doors.push({id,pivot,axis,side,open:false,current:0,group});
  }
  function kitchen(){
    // One straight run against the rear wall leaves a clear route from the end window.
    box(ground,'kitchen_rear_back',.30,11.57,.04,8.05,11.72,2.76,wood);
    for(const x of [.30,2.24,4.18,6.11,7.93])box(ground,`kitchen_rear_partition_${x}`,x,9.48,.04,x+.12,11.72,2.76,wood);
    for(const h of [.04,1.35,2.63])box(ground,`kitchen_rear_shelf_${h}`,.30,9.48,h,8.05,11.72,h+.13,wood);
    box(ground,'kitchen_rear_worktop',.22,9.40,2.76,8.13,11.78,3.02,counter);
    box(ground,'kitchen_upper_back',.35,11.60,5.18,7.95,11.72,7.70,wood);
    for(const x of [.35,2.24,4.18,6.11,7.83])box(ground,`kitchen_upper_partition_${x}`,x,10.75,5.18,x+.12,11.72,7.70,wood);
    for(const h of [5.18,6.38,7.57])box(ground,`kitchen_upper_shelf_${h}`,.35,10.75,h,7.95,11.72,h+.13,wood);
    for(const [id,a,b] of [['base1',.38,2.22],['base2',2.30,4.15],['base3',4.23,6.08],['base4',6.16,7.95]]){
      hinged(ground,`kitchen_${id}`,a,9.42,.17,b-a,2.40);
    }
    for(const [id,a,b] of [['wall1',.42,2.20],['wall2',2.30,4.14],['wall3',4.24,6.08],['wall4',6.18,7.88]]){
      hinged(ground,`kitchen_${id}`,a,10.70,5.26,b-a,2.30);
    }
    // Sink, tap and cooktop sit on the counter without intersecting the upper cupboards.
    ellipse(ground,'kitchen_sink',5.22,10.48,2.98,.66,.45,.07,chrome);
    ellipse(ground,'kitchen_sink_basin',5.22,10.48,2.98,.49,.30,.035,dark);
    cylinder(ground,'kitchen_tap_post',5.22,11.11,3.01,.06,.57,chrome);
    box(ground,'kitchen_tap_spout',5.18,10.61,3.52,5.26,11.13,3.60,chrome);
    box(ground,'kitchen_hob',6.42,9.85,3.02,7.60,10.92,3.055,dark);
    for(const [x,d] of [[6.71,10.15],[7.32,10.15],[6.71,10.64],[7.32,10.64]])
      ellipse(ground,`kitchen_burner_${x}_${d}`,x,d,3.057,.13,.13,.008,chrome);
  }
  function wardrobe(group,prefix,base){
    // The 2 x 5 ft dressing cupboard occupies the rear service bay only.
    box(group,`${prefix}_case_back`,39.76,7.10,base,39.94,11.89,base+7.9,wood);
    box(group,`${prefix}_case_end`,38.10,11.78,base,39.90,11.93,base+7.9,wood);
    box(group,`${prefix}_case_top`,38.10,7.10,base+7.72,39.90,11.90,base+7.9,wood);
    box(group,`${prefix}_shelf`,38.10,7.10,base+5.0,39.82,11.76,base+5.12,wood);
    hinged(group,`${prefix}_cupboard_left`,38.05,7.12,base+.10,2.24,7.5,'z',1);
    hinged(group,`${prefix}_cupboard_right`,38.05,11.78,base+.10,2.24,7.5,'z',-1);
  }
  function bathroom(group,prefix,base){
    const floor=base;
    // The vanity and mirror sit flush against the bedroom-side wall.
    box(group,`${prefix}_vanity`,35.12,.72,floor,36.62,2.28,floor+2.45,wood);
    ellipse(group,`${prefix}_basin_rim`,35.87,1.50,floor+2.45,.62,.52,.17,ceramic);
    ellipse(group,`${prefix}_basin_bowl`,35.87,1.50,floor+2.62,.43,.33,.025,counter);
    cylinder(group,`${prefix}_tap`,35.87,2.02,floor+2.62,.055,.55,chrome);
    box(group,`${prefix}_tap_spout`,35.82,1.55,floor+3.13,35.92,2.06,floor+3.20,chrome);
    box(group,`${prefix}_mirror`,35.08,.83,floor+3.40,35.15,2.17,floor+6.40,glass);
    // Keep the WC under the front window and separated from the washbasin.
    ellipse(group,`${prefix}_wc_pedestal`,38.25,1.75,floor,.60,.76,1.28,ceramic);
    ellipse(group,`${prefix}_wc_bowl`,38.25,1.75,floor+1.28,.73,.88,.36,ceramic);
    ellipse(group,`${prefix}_wc_seat`,38.25,1.75,floor+1.64,.69,.84,.09,ceramic);
    box(group,`${prefix}_wc_cistern`,37.65,2.56,floor+1.38,38.85,3.03,floor+2.48,ceramic);
    // The shower occupies the rear right corner, with an opening by the entry.
    box(group,`${prefix}_shower_tray`,38.15,4.18,floor,39.82,6.68,floor+.16,ceramic);
    box(group,`${prefix}_shower_screen`,38.10,4.18,floor+.16,38.16,5.50,floor+6.75,glass);
    box(group,`${prefix}_shower_screen_edge`,38.08,4.16,floor+.16,38.18,4.23,floor+6.75,chrome);
    cylinder(group,`${prefix}_shower_riser`,39.72,6.20,floor+2.50,.045,4.12,chrome);
    box(group,`${prefix}_shower_arm`,39.20,6.14,floor+6.51,39.74,6.23,floor+6.60,chrome);
    ellipse(group,`${prefix}_shower_head`,39.20,6.20,floor+6.36,.32,.32,.09,chrome);
    cylinder(group,`${prefix}_shower_mixer`,39.72,6.20,floor+3.50,.13,.15,chrome);
  }
  kitchen();wardrobe(ground,'ground',0);wardrobe(upper,'upper',9.1);
  bathroom(ground,'ground',0);bathroom(upper,'upper',9.1);

  return {
    hit(ray){
      if(!ground.visible&&!upper.visible)return false;
      const hit=ray.intersectObjects(clickTargets.filter(item=>item.group.visible).map(item=>item.mesh),false)[0];
      if(!hit)return false;
      const door=doors.find(item=>item.id===hit.object.userData.cabinetId);
      if(!door)return false;
      door.open=!door.open;return true;
    },
    setVisibility(level,show){ground.visible=show;upper.visible=show&&level!=='ground';},
    setKind(kind,open){for(const door of doors)if(door.id.startsWith(kind))door.open=open;},
    close(){for(const door of doors)door.open=false;},
    update(dt){const alpha=1-Math.exp(-Math.min(dt,.1)*8);for(const door of doors){const goal=door.open*door.side*(door.axis==='x'?-1:1)*Math.PI*.42;door.current+=(goal-door.current)*alpha;door.pivot.rotation.y=door.current;}},
    setDoorColor(color){doorWood.color.set(color);}
  };
}

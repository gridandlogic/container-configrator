import * as THREE from 'three';

const FT=.3048;
export function createStairRailSystem(scene){
  const group=new THREE.Group();group.name='continuous_stair_rails';scene.add(group);
  const material=new THREE.MeshStandardMaterial({color:'#1b2a2f',metalness:.62,roughness:.28});
  const axis=new THREE.Vector3(0,1,0);
  function tube(name,from,to,radius){
    const a=new THREE.Vector3(from[0]*FT,from[2]*FT,-from[1]*FT);
    const b=new THREE.Vector3(to[0]*FT,to[2]*FT,-to[1]*FT);
    const direction=b.clone().sub(a);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius*FT,radius*FT,direction.length(),10),material);
    mesh.name=name;mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(axis,direction.normalize());
    mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }
  for(const x of [-3.12,-.28]){
    for(let i=0;i<=12;i+=2){
      const depth=-2+i*13/12,step=i*9.1/12;
      tube(`stair_post_${x}_${i}`,[x,depth,step],[x,depth,step+2.75],.055);
    }
    tube(`stair_top_rail_${x}`,[x,-2,2.75],[x,11,11.85],.075);
    tube(`stair_mid_rail_${x}`,[x,-2,1.50],[x,11,10.60],.052);
    tube(`stair_landing_post_${x}`,[x,12,9.1],[x,12,11.85],.055);
    tube(`stair_landing_top_${x}`,[x,11,11.85],[x,12,11.85],.075);
    tube(`stair_landing_mid_${x}`,[x,11,10.60],[x,12,10.60],.052);
  }
  // Close the narrow gap between the inner stair rail and terrace deck edge.
  tube('stair_terrace_top_joint',[-.28,12,11.85],[0,12,11.85],.075);
  tube('stair_terrace_mid_joint',[-.28,12,10.60],[0,12,10.60],.052);
  return {
    setVisibility(level,stair){group.visible=stair&&level!=='ground';},
    setColor(color){material.color.set(color);},
    group
  };
}

import * as THREE from "three";

/** Reuse a tapered leaf mesh for the whole crown. */
export function planter(x: number, y: number, z: number, height: number) {
  const pot = new THREE.Group();
  pot.name = "Terracotta planter";
  pot.position.set(x, y, z);
  pot.scale.setScalar(height / 1.55);
  const clay = new THREE.MeshStandardMaterial({ color: "#b98d6c", roughness: .83 });
  const wood = new THREE.MeshStandardMaterial({ color: "#644932", roughness: .92 });
  function cylinder(top: number, bottom: number, h: number, base: number, mat: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 20), mat);
    mesh.position.y = base + h / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    pot.add(mesh);
  }
  cylinder(.21, .15, .37, 0, clay);
  cylinder(.224, .22, .054, .34, clay);
  cylinder(.20, .2, .012, .39, wood);
  cylinder(.014, .032, .92, .4, wood);
  const leaf = new THREE.SphereGeometry(1, 7, 5);
  const leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({roughness:.68}), 240);
  const branches = new THREE.InstancedMesh(new THREE.CylinderGeometry(.004,.012,1,6), wood, 20);
  const tmp = new THREE.Object3D();
  const up = new THREE.Vector3(0,1,0);
  for (let i=0; i<20; i++) {
    const angle = i * 2.39996;
    const radius = .34 - .012*i;
    const start = new THREE.Vector3(0,.67 + i*.03,0);
    const delta = new THREE.Vector3(radius*Math.cos(angle),.27,radius*Math.sin(angle));
    tmp.position.copy(start).addScaledVector(delta,.5);
    tmp.scale.set(1,delta.length(),1);
    tmp.quaternion.setFromUnitVectors(up,delta.clone().normalize());
    tmp.updateMatrix();
    branches.setMatrixAt(i,tmp.matrix);
    for (let j=0; j<12; j++) {
      const k = i*12+j;
      const a = angle + (j % 2 ? 1 : -1) * .86;
      tmp.position.copy(start).addScaledVector(delta,.26+j*.066);
      tmp.position.x += .06*Math.cos(a);
      tmp.position.z += .06*Math.sin(a);
      tmp.scale.set(.102,.012,.038);
      tmp.rotation.set(Math.sin(k)*.8,-a,.32 + Math.sin(k*7)*.35,"YXZ");
      tmp.updateMatrix();
      leaves.setMatrixAt(k,tmp.matrix);
      leaves.setColorAt(k,new THREE.Color().setHSL(.19 + .04*Math.sin(k),.43,.21+.09*Math.cos(k*4)+i*.004));
    }
  }
  leaves.castShadow = branches.castShadow = true;
  pot.add(leaves,branches);
  return pot;
}

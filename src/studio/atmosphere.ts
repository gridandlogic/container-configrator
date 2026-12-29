import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Integrate exponentially decreasing haze along the view ray, in metres.
export function gradeMaterials(root: THREE.Object3D) {
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!(material instanceof THREE.MeshStandardMaterial) || material.userData.graded) continue;
      material.userData.graded = true;
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <tonemapping_fragment>", `
          float rayLength = length(vViewPosition);
          float dy = (vec4(-vViewPosition, 0.0) * viewMatrix).y;
          float h = clamp(dy * .4, -20., 20.);
          float integral = abs(h) < .001 ? 1. : (1. - exp(-h)) / h;
          float density = .003 * rayLength * exp(-.4 * max(cameraPosition.y,0.)) * integral;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.84,.81,.75), min(.19,1. - exp(-density)));
          float luma = dot(gl_FragColor.rgb, vec3(.2126,.7152,.0722));
          gl_FragColor.rgb = max(vec3(0.),mix(vec3(luma),gl_FragColor.rgb,1.06)*vec3(1.035,1.,.97));
          #include <tonemapping_fragment>
        `);
      };
      material.needsUpdate = true;
    }
  });
}

export function atmosphere(scene: THREE.Scene, x = 0, y = -.002, z = 0) {
  const mirror = new Reflector(new THREE.PlaneGeometry(36, 36), {
    textureWidth: 512, textureHeight: 512, multisample: 0, color: 0x808080, clipBias: .002,
  });
  mirror.rotation.x = -Math.PI/2;
  mirror.position.set(x,y,z);
  const surface = mirror.material as THREE.ShaderMaterial;
  surface.transparent = true;
  surface.depthWrite = false;
  surface.fragmentShader = surface.fragmentShader.replace("#include <colorspace_fragment>",
    "#include <colorspace_fragment>\n gl_FragColor.a = .105;");
  mirror.renderOrder = -1;
  scene.add(mirror);

  const vertices = new Float32Array(180 * 3);
  for (let i = 0; i < vertices.length; i += 3) {
    const angle = i * 2.4, radius = 7 + 4 * Math.sin(i * .31);
    vertices[i] = radius * Math.cos(angle);
    vertices[i+1] = (i * .618) % 6;
    vertices[i+2] = radius * Math.sin(angle);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: "#ffe6af", size: .025, opacity: .48, transparent: true, depthWrite: false,
  }));
  dust.position.set(x,y,z);
  scene.add(dust);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    update(time: number, enabled: boolean) {
      mirror.visible = enabled;
      dust.visible = enabled && !reduced.matches;
      dust.rotation.y = time * .000018;
      dust.position.y = y + .18 * Math.sin(time * .0008);
      return dust.visible;
    },
    dispose() {
      scene.remove(mirror,dust);
      mirror.dispose();
      mirror.geometry.dispose();
      geometry.dispose();
      dust.material.dispose();
    }
  };
}

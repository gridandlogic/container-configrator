import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { containerDimensions, StudioConfig, WINDOWS } from "./config";
import { corrugatedWall, Opening, physicalPlane } from "./geometry";
import { StudioAssets } from "./assets";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildInterior } from "./interior";
import { doorGeometry, windowPosition } from "./layout";
import { optimizeModel } from "./optimize";
import { planter } from "./landscape";
import { facadeWindows } from "./openings";

function buildContainerUnit(config: StudioConfig, assets: StudioAssets, includeInterior = true, shell: { openSides?: ("left" | "right")[]; converted?: boolean } = {}) {
  const root = new THREE.Group();
  root.name = "ISO container";
  const converted = shell.converted ?? (Boolean(config.catalogId) || config.buildingType !== "standard" || config.layout.length > 0);
  const {
    length: L,
    width: W,
    height: H,
    base: B,
    floor: F,
  } = containerDimensions(config);
  const paint = config.cladding === "cedar" ? assets.pbr("wood/natural-oak", config.color) : new THREE.MeshStandardMaterial({
    name: "painted-steel",
    color: config.color,
    roughness: 0.7,
    metalness: 0.24,
    bumpMap: assets.paintTexture(),
    bumpScale: 0.0006,
    roughnessMap: assets.paintTexture(),
    side: THREE.DoubleSide,
  });
  paint.name = "painted-steel";
  paint.side = THREE.DoubleSide;
  const frame = new THREE.MeshStandardMaterial({
    color: config.frameColor ?? "#202628",
    roughness: 0.38,
    metalness: 0.7,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: "#b9c1bf",
    roughness: 0.27,
    metalness: 0.88,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: "#181b19",
    roughness: 0.8,
  });
  const white = new THREE.MeshStandardMaterial({
    color: "#efefea",
    roughness: 0.4,
    metalness: 0.1,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    name: "clear-architectural-glass",
    color: "#ffffff",
    metalness: 0,
    // Roughness selects blurred transmission mip levels. Polished panes use zero.
    roughness: 0,
    transmission: 0,
    transparent: true,
    opacity: 0.19,
    thickness: 0.006,
    ior: 1.52,
    envMapIntensity: 1,
    side: THREE.DoubleSide,
  });
  const geometries = new Map<string, THREE.BufferGeometry>();
  const box = (
    group: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material = paint,
    bevel = false,
  ) => {
    const key = [w, h, d, bevel].join(":");
    if (!geometries.has(key))
      geometries.set(
        key,
        bevel
          ? new RoundedBoxGeometry(
              w,
              h,
              d,
              1,
              Math.min(0.008, w / 5, h / 5, d / 5),
            )
          : new THREE.BoxGeometry(w, h, d),
      );
    const mesh = new THREE.Mesh(geometries.get(key), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const pipe = (
    group: THREE.Object3D,
    r: number,
    height: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material = chrome,
  ) => {
    const key = `pipe:${r}:${height}`;
    if (!geometries.has(key))
      geometries.set(key, new THREE.CylinderGeometry(r, r, height, 10));
    const mesh = new THREE.Mesh(geometries.get(key), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  // Eight corner castings with through-holes; dimensions approximate ISO 1161 fittings.
  const castingShape = new THREE.Shape();
  castingShape.moveTo(-0.089, -0.059);
  castingShape.lineTo(0.089, -0.059);
  castingShape.lineTo(0.089, 0.059);
  castingShape.lineTo(-0.089, 0.059);
  castingShape.closePath();
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.035, 0.023, 0, Math.PI * 2, true, 0);
  castingShape.holes.push(hole);
  const castingGeometry = new THREE.ExtrudeGeometry(castingShape, {
    curveSegments: 6,
    depth: 0.162,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 1,
    steps: 1,
  });
  castingGeometry.translate(0, 0, -0.081);
  const castings = new THREE.InstancedMesh(castingGeometry, paint, config.containers === 2 ? 12 : 8);
  castings.name = "Instanced corner castings"; castings.castShadow = true; castings.receiveShadow = true;
  const castingMatrix = new THREE.Matrix4(); let castingIndex = 0;
  root.add(castings);
  for (const x of [-L / 2 + 0.05, L / 2 - 0.05])
    for (const z of config.containers === 2 ? [-W / 2 + 0.035, 0, W / 2 - 0.035] : [-W / 2 + 0.035, W / 2 - 0.035]) {
      box(root, 0.14, H - 0.1, 0.13, x, B + H / 2, z, paint, true);
      for (const y of [B + 0.045, B + H - 0.04]) {
        castings.setMatrixAt(castingIndex++, castingMatrix.makeTranslation(x, y, z));
      }
      box(
        root,
        0.28,
        0.16,
        0.28,
        x,
        0.08,
        z,
        new THREE.MeshStandardMaterial({ color: "#c3c3b7", roughness: 0.98 }),
        true,
      );
    }
  for (const z of config.containers === 2 ? [-W / 2, 0, W / 2] : [-W / 2, W / 2]) {
    box(root, L - 0.18, 0.15, 0.1, 0, B + 0.08, z, paint, true);
    box(root, L - 0.18, 0.11, 0.11, 0, B + H - 0.045, z, paint, true);
  }
  for (const x of [-L / 2, L / 2]) {
    box(root, 0.1, 0.15, W - 0.2, x, B + 0.08, 0, paint, true);
    box(root, 0.1, 0.11, W - 0.2, x, B + H - 0.045, 0, paint, true);
  }
  box(root, L - 0.18, 0.13, W - 0.14, 0, F - 0.07, 0, frame);
  const floorMaterial = assets.pbr(
    `wood/${config.floor}`,
    config.floor === "dark-walnut" ? "#806451" : "#ffffff",
  );
  floorMaterial.roughness = .72;
  const floor = new THREE.Mesh(physicalPlane(L - 0.2, W - 0.15), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = F + 0.003;
  floor.receiveShadow = true;
  root.add(floor);
  if (config.containers === 2)
    box(root, L - 0.22, 0.008, 0.025, 0, F + 0.011, 0, chrome);
  const window = WINDOWS.find((w) => w.id === config.windowStyle)!;
  const windowW = Math.min(window.w, L * 0.32),
    windowH = Math.min(window.h, H - 0.42);
  const windowY =
    windowH > 1.8
      ? F + windowH / 2 + 0.035
      : Math.min(B + H - 0.3 - windowH / 2, F + 1.05 + windowH / 2);
  const { width: doorW, x: doorX } = doorGeometry(config.doorStyle, L, config.doorPositionFt);
  const doorH = Math.min(2.134, H - .34);
  const movingPart = (object: THREE.Object3D, action: "side" | "cargo", property: "x" | "rotationY", closed: number, open: number) => {
    object.userData.doorMotion = { action, property, closed, open };
    return object;
  };
  const frameOpening = (
    wall: THREE.Group,
    o: Opening,
    material: THREE.Material,
    thickness = 0.045,
  ) => {
    for (const x of [o.x - o.width / 2, o.x + o.width / 2])
      box(wall, thickness, o.height + 0.08, 0.1, x, o.y, 0.035, material, true);
    for (const y of [o.y - o.height / 2, o.y + o.height / 2])
      box(wall, o.width + thickness, 0.045, 0.1, o.x, y, 0.035, material, true);
    // The reveal occupies the wall depth, linking the exterior steel to the interior lining.
    for (const x of [o.x - o.width / 2 + 0.02, o.x + o.width / 2 - 0.02])
      box(wall, 0.02, o.height, 0.085, x, o.y, -0.017, white);
    for (const y of [o.y - o.height / 2 + 0.015, o.y + o.height / 2 - 0.015])
      box(wall, o.width, 0.02, 0.085, o.x, y, -0.017, white);
  };
  // Keep the original opening tappable even when the leaf is edge-on.
  function addDoorTarget(group: THREE.Group, opening: Opening) {
    const target = new THREE.Mesh(new THREE.PlaneGeometry(opening.width, opening.height),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    target.position.set(opening.x, opening.y, 0);
    group.add(target);
  }
  const shutter = (wall: THREE.Group, o: Opening, action?: "side" | "rear") => {
    frameOpening(wall, o, chrome, 0.065);
    const moving = new THREE.Group();
    if (action) moving.userData.doorAction = action;
    addDoorTarget(moving, o);
    wall.add(moving);
    box(
      moving,
      o.width + 0.16,
      0.19,
      0.22,
      o.x,
      o.y + o.height / 2 + 0.08,
      0.085,
      white,
      true,
    );
    const open = action === "side" ? config.sideDoorOpen : config.rearRollupOpen;
    const curtain = new THREE.Group();
    curtain.position.y = o.y + o.height / 2;
    curtain.scale.y = open ? .06 : 1;
    curtain.userData.doorMotion = { action, property: "scaleY", closed: 1, open: .06 };
    moving.add(curtain);
    const count = Math.ceil(o.height / 0.065),
      geometry = new THREE.BoxGeometry(
        o.width - 0.055,
        o.height / count - 0.002,
        0.024,
      );
    const slats = new THREE.InstancedMesh(geometry, chrome, count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      matrix.makeTranslation(
        o.x,
        -o.height + (i + .5) * o.height / count,
        0.033,
      );
      slats.setMatrixAt(i, matrix);
    }
    slats.castShadow = true;
    slats.receiveShadow = true;
    curtain.add(slats);
    box(curtain, .19, .025, .055, o.x, -o.height + .2, .06, frame);
  };
  const liningMaterial = () => {
    if (config.walls === "steel") return paint;
    if (config.walls === "wood" || config.walls === "concrete") {
      const material = assets.pbr(
        config.walls === "wood" ? "wood/natural-oak" : "walls/concrete",
        config.walls === "wood" ? "#ded4bc" : "#e0e1da",
      );
      material.side = THREE.DoubleSide;
      return material;
    }
    return new THREE.MeshStandardMaterial({
      color: config.walls === "dark" ? "#363a37" : "#eeeee8",
      roughness: config.walls === "white-steel" ? 0.46 : 0.85,
      metalness: config.walls === "white-steel" ? 0.15 : 0,
      side: THREE.DoubleSide,
    });
  };
  const addWall = (
    width: number,
    height: number,
    openings: Opening[],
    x: number,
    z: number,
    rotation: number,
    doorAction?: "side" | "rear",
  ) => {
    const wall = new THREE.Group();
    wall.position.set(x, F, z);
    wall.rotation.y = rotation;
    root.add(wall);
    const translated = openings.map((o) => ({ ...o, y: o.y - F }));
    const exterior = new THREE.Mesh(
      corrugatedWall(width, height, translated, config.cladding === "panel" ? 0 : config.cladding === "cedar" ? .006 : .025, config.cladding === "cedar" ? .14 : config.catalogId === "family" ? .16 : .27),
      paint,
    );
    exterior.castShadow = true;
    exterior.receiveShadow = true;
    wall.add(exterior);
    const interior = new THREE.Mesh(
      corrugatedWall(
        width,
        height,
        translated,
        config.walls === "steel" || config.walls === "white-steel" ? 0.017 : 0,
      ),
      liningMaterial(),
    );
    interior.position.z = -0.058;
    interior.receiveShadow = true;
    wall.add(interior);
    if (!["steel", "white-steel"].includes(config.walls)) {
      // Skirting follows solid wall spans so it never crosses a doorway.
      const floorGaps = translated
        .filter((o) => o.y - o.height / 2 < 0.1)
        .sort((a, b) => a.x - b.x);
      let start = -width / 2;
      for (const end of [
        ...floorGaps.map((o) => ({
          left: o.x - o.width / 2,
          right: o.x + o.width / 2,
        })),
        { left: width / 2, right: width / 2 },
      ]) {
        if (end.left > start)
          box(
            wall,
            end.left - start,
            0.075,
            0.015,
            (start + end.left) / 2,
            0.038,
            -0.066,
            config.walls === "dark" ? frame : white,
          );
        start = end.right;
      }
    }
    for (const o of translated) {
      if (o.kind === "roll-up") {
        shutter(wall, o, doorAction);
        continue;
      }
      const vinyl = o.kind === "door" && config.doorStyle === "vinyl";
      frameOpening(wall, o, vinyl ? white : frame);
      if (o.kind === "window") {
        box(wall, o.width + .16, .04, .18, o.x, o.y - o.height/2 - .036, .05, frame);
        box(wall, o.width + .14, .045, .14, o.x, o.y + o.height/2 + .036, .05, frame);
      }
      const moving = new THREE.Group();
      if (o.kind === "door" && doorAction) {
        moving.userData.doorAction = doorAction;
        addDoorTarget(moving, o);
      }
      wall.add(moving);
      if (o.kind === "window" || config.doorStyle === "sliding" || vinyl) {
        const panes =
          o.kind === "window"
            ? config.windowStyle === "small" || config.windowStyle === "picture"
              ? 1
              : 2
            : 2;
        const paneW = (o.width - 0.06) / panes;
        for (let i = 0; i < panes; i++) {
          const pane = box(
            moving,
            paneW - 0.025,
            o.height - 0.065,
            0.012,
            o.x - o.width / 2 + 0.03 + paneW * (i + 0.5) + (o.kind === "door" && config.sideDoorOpen && i === 1 ? -paneW : 0),
            o.y,
            i % 2 === 0 ? 0.021 : -0.003,
            glass,
          );
          pane.castShadow = false;
          if (o.kind === "door" && i === 1) movingPart(pane, "side", "x", pane.position.x + (config.sideDoorOpen ? paneW : 0), pane.position.x + (config.sideDoorOpen ? 0 : -paneW));
          if (i > 0) {
            const divider = box(
              moving,
              0.028,
              o.height - 0.04,
              0.065,
              o.x - o.width / 2 + 0.03 + paneW * i + (o.kind === "door" && config.sideDoorOpen ? -paneW : 0),
              o.y,
              0.027,
              vinyl ? white : frame,
            );
            if (o.kind === "door") movingPart(divider, "side", "x", divider.position.x + (config.sideDoorOpen ? paneW : 0), divider.position.x + (config.sideDoorOpen ? 0 : -paneW));
          }
        }
        if (o.kind === "door") {
          const handle = box(moving, 0.022, 0.21, 0.025, o.x + 0.05 + (config.sideDoorOpen ? -paneW : 0), o.y - 0.12, 0.073, frame);
          movingPart(handle, "side", "x", o.x + .05, o.x + .05 - paneW);
          for (const delta of [-0.02, 0.02])
            box(
              wall,
              o.width,
              0.014,
              0.02,
              o.x,
              o.y - o.height / 2 + 0.023,
              0.035 + delta,
              chrome,
            );
        }
      } else {
        const hinge = new THREE.Group();
        hinge.position.x = o.x - o.width / 2 + 0.03;
        hinge.rotation.y = config.sideDoorOpen ? -Math.PI * 0.55 : 0;
        movingPart(hinge, "side", "rotationY", 0, -Math.PI * .55);
        moving.add(hinge);
        const leafWidth = o.width - .06;
        const leafHeight = o.height - .06;
        if (config.doorStyle === "glazed") {
          const rail = .075;
          for (const side of [-1, 1]) {
            box(hinge, rail, leafHeight, .05, leafWidth / 2 + side * (leafWidth - rail) / 2, o.y, .027, frame);
            box(hinge, leafWidth - 2 * rail, rail, .05, leafWidth / 2, o.y + side * (leafHeight - rail) / 2, .027, frame);
          }
          box(hinge, leafWidth - 2 * rail, leafHeight - 2 * rail, .012, leafWidth / 2, o.y, .027, glass).castShadow = false;
        } else {
          box(hinge, leafWidth, leafHeight, .048, leafWidth / 2, o.y, .027, white, true);
        }
        box(
          hinge,
          0.016,
          0.105,
          0.035,
          o.width - 0.16,
          o.y - 0.08,
          0.073,
          chrome,
          true,
        );
        for (const y of [o.y - o.height * 0.32, o.y + o.height * 0.32])
          box(
            hinge,
            0.025,
            0.1,
            0.07,
            0.016,
            y,
            0.04,
            chrome,
            true,
          );
      }
    }
    return wall;
  };
  const facade = facadeWindows(config, L);
  for (const side of ["left", "right"] as const) {
    if (shell.openSides?.includes(side)) continue;
    const sign = side === "left" ? 1 : -1,
      openings: Opening[] = [];
    if (
      config.windowStyle !== "none" &&
      (config.windowSide === side || config.windowSide === "both")
    )
      for (const opening of facade.filter(o => o.side === side)) {
        const height = opening.privacy ? .35 : windowH;
        const head = Math.min(doorH + .025, H + B - F - .2);
        openings.push({
          x: opening.x * sign,
          y: config.catalogId ? F + head - height / 2 : windowY,
          width: opening.width, height, kind: "window",
        });
      }
    if (config.doorStyle !== "none" && config.doorSide === side)
      openings.push({
        x: doorX * sign,
        y: F + doorH / 2 + 0.025,
        width: doorW,
        height: doorH,
        kind: config.doorStyle === "roll-up" ? "roll-up" : "door",
      });
    const sideWall = addWall(
      L - 0.18,
      H + B - F - 0.075,
      openings,
      0,
      sign * (W / 2 - 0.018),
      side === "left" ? 0 : Math.PI,
      "side",
    );
    sideWall.name = `container-side-wall-${side}`;
    sideWall.userData.cutawayWall = true;

  }
  const rearOpening: Opening[] = config.rearRollup
    ? [{ x: 0, y: F + 1.05, width: 1.9, height: 2.1, kind: "roll-up" }]
    : [];
  const rear = addWall(
    W - 0.18,
    H + B - F - 0.075,
    rearOpening,
    -L / 2 + 0.02,
    0,
    -Math.PI / 2,
    "rear",
  );
  rear.name = "container-end-wall-rear";
  rear.userData.cutawayWall = true;
  if (config.vents)
    for (const x of [-0.83, 0.83]) {
      box(rear, 0.32, 0.3, 0.065, x, H - 0.5, 0.05, chrome, true);
      for (let i = 0; i < 7; i++)
        box(rear, 0.26, 0.016, 0.025, x, H - 0.61 + i * 0.032, 0.091, rubber);
    }
  if (converted) {
    const end = addWall(W - .18, H + B - F - .075,
      (config.terraceFt ?? 0) > 0 ? [{ x: 0, y: F + doorH / 2 + .025, width: .914, height: doorH, kind: "door" }] : config.windowStyle !== "none" ? [{ x: 0, y: F + 1.4, width: Math.min(1.3, W - .6), height: 1.0, kind: "window" }] : [],
      L / 2 - .018, 0, Math.PI / 2, "side");
    end.name = "Finished residential end wall";
    end.userData.cutawayWall = true;
  } else {
  // Cargo hardware is retained only for an empty, original shipping shell.
  const cargo = new THREE.Group();
  cargo.name = "container-end-wall-cargo";
  cargo.userData.cutawayWall = true;
  cargo.userData.doorAction = "cargo";
  cargo.position.set(L / 2 + 0.016, F, 0);
  cargo.rotation.y = Math.PI / 2;
  root.add(cargo);
  const bayWidth = W / config.containers;
  const leafWidth = (bayWidth - 0.23) / 2,
    leafHeight = H + B - F - 0.12;
  for (const bay of config.containers === 2 ? [-bayWidth / 2, bayWidth / 2] : [0])
  for (const sign of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.x = bay + sign * (bayWidth / 2 - 0.115);
    hinge.rotation.y = config.cargoOpen ? sign * Math.PI * 0.63 : 0;
    movingPart(hinge, "cargo", "rotationY", 0, sign * Math.PI * .63);
    cargo.add(hinge);
    const center = (-sign * leafWidth) / 2;
    const leafGeometry = corrugatedWall(leafHeight, leafWidth, [], 0.025, 0.54);
    leafGeometry.rotateZ(Math.PI / 2);
    leafGeometry.translate(leafWidth / 2, leafHeight / 2, 0);
    const leaf = new THREE.Mesh(leafGeometry, paint);
    leaf.position.x = center;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    hinge.add(leaf);
    for (const edge of [center - leafWidth / 2, center + leafWidth / 2])
      box(
        hinge,
        0.035,
        leafHeight,
        0.055,
        edge,
        leafHeight / 2,
        0.028,
        paint,
        true,
      );
    for (const y of [0.035, leafHeight - 0.035])
      box(hinge, leafWidth, 0.065, 0.055, center, y, 0.033, paint, true);
    box(
      hinge,
      0.013,
      leafHeight,
      0.06,
      center - (sign * leafWidth) / 2,
      leafHeight / 2,
      0.039,
      rubber,
    );
    for (const delta of [-leafWidth * 0.28, leafWidth * 0.28]) {
      const x = center + delta;
      pipe(hinge, 0.015, leafHeight - 0.11, x, leafHeight / 2, 0.072);
      for (const y of [
        0.11,
        leafHeight * 0.3,
        leafHeight * 0.71,
        leafHeight - 0.11,
      ])
        box(hinge, 0.062, 0.065, 0.042, x, y, 0.081, chrome, true);
      box(hinge, 0.21, 0.027, 0.035, x - sign * 0.09, 0.88, 0.1, chrome, true);
      box(hinge, 0.07, 0.105, 0.027, x, 0.88, 0.108, chrome, true);
    }
    for (const y of [0.28, 0.82, 1.45, leafHeight - 0.25])
      box(hinge, 0.12, 0.06, 0.085, sign * 0.014, y, 0.047, chrome, true);
  }
  }
  const roofMaterial = new THREE.MeshStandardMaterial({ color: config.roofColor ?? "#30383d", roughness: .62, metalness: .3, side: THREE.DoubleSide });
  if (!config.cutaway && (!config.roofProfile || config.roofProfile === "flat")) {
    const roof = new THREE.Mesh(
      corrugatedWall(L - 0.12, W - 0.12, [], 0.012),
      roofMaterial,
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.set(0, B + H - 0.045, (W - 0.12) / 2);
    roof.castShadow = true;
    root.add(roof);
    if (config.walls !== "steel" && config.walls !== "white-steel") {
      const ceiling = new THREE.Mesh(physicalPlane(L - 0.2, W - 0.16), white);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = B + H - 0.085;
      root.add(ceiling);
    }
  }
  const entranceSide = config.doorSide === "left" ? 1 : -1;
  if (config.steps && config.doorStyle !== "none") {
    const tread = assets.pbr("wood/natural-oak", "#cfaa84");
    for (let i = 0; i < 2; i++) {
      const z = entranceSide * (W / 2 + .5 - .33*i);
      const height = (F - .025) * (i+1)/2;
      box(root, doorW+.32, height-.035, .32, doorX, (height-.035)/2, z, frame);
      box(root, doorW+.36, .035, .34, doorX, height-.0175, z, tread);
    }
  }
  if (config.catalogId && config.doorStyle !== "none" && config.lights) {
    const glow = new THREE.MeshStandardMaterial({color:"#ffe1ae", emissive:"#ffb354", emissiveIntensity:2});
    for (const sign of [-1,1]) {
      const x = doorX + sign * (doorW/2 + .27);
      if (Math.abs(x) > L/2-.2 || facade.some(o => o.side === config.doorSide && Math.abs(o.x-x)<o.width/2+.14)) continue;
      const z = entranceSide*(W/2+.07);
      box(root,.115,.26,.14,x,F+1.87,z,frame,true);
      box(root,.09,.15,.02,x,F+1.87,z+entranceSide*.075,glow);
    }
  }
  if (config.lights && !config.cutaway) {
    const lightMat = new THREE.MeshStandardMaterial({
      color: "#fff3d8",
      emissive: "#ffe2b0",
      emissiveIntensity: 1.3,
    });
    for (const x of [-L * 0.24, L * 0.24]) {
      const fixture = pipe(root, 0.045, 0.016, x, B + H - 0.1, 0, lightMat);
      fixture.castShadow = false;
      const light = new THREE.PointLight("#ffdda2", 4.8, 5, 2);
      light.position.set(x, B + H - 0.23, 0);
      root.add(light);
    }
  }
  if (config.ac) {
    const indoor = new THREE.Group();
    indoor.name = "indoor-ac-slot";
    indoor.position.set(0, B + H - 0.42, -W / 2 + 0.22);
    root.add(indoor);
    const outdoor = new THREE.Group();
    outdoor.name = "outdoor-ac-slot";
    outdoor.position.set(0, 0.49, -W / 2 - 0.35);
    outdoor.rotation.y = Math.PI;
    root.add(outdoor);
    for (const x of [-0.28, 0.28]) {
      box(root, 0.038, 0.36, 0.038, x, 0.63, -W / 2 - 0.08, chrome);
      box(root, 0.038, 0.038, 0.48, x, 0.47, -W / 2 - 0.29, chrome);
    }
    const serviceTop = B + H - 0.42;
    pipe(
      root,
      0.022,
      serviceTop - 0.8,
      0.51,
      (serviceTop + 0.8) / 2,
      -W / 2 - 0.08,
      white,
    );
  }
  if (!config.cutaway && config.roofProfile && config.roofProfile !== "flat") {
    const rise = config.roofProfile === "gable" ? .65 : .48;
    const half = W / 2 + .22;
    if (config.roofProfile === "gable") {
      for (const sign of [-1, 1]) {
        const panel = box(root, L + .35, .09, Math.hypot(half, rise), 0, B + H + rise / 2, sign * half / 2, roofMaterial);
        panel.rotation.x = sign * Math.atan2(rise, half);
      }
    } else {
      const panel = box(root, L + .35, .09, Math.hypot(W + .4, rise), 0, B + H + rise / 2, 0, roofMaterial);
      panel.rotation.x = Math.atan2(rise, W + .4);
    }
    // Close the long eaves at the actual roof plane, including the overhang.
    const eave = config.roofProfile === "gable"
      ? rise * (1 - W / (2 * half))
      : rise * .2 / (W + .4);
    for (const sign of [-1, 1]) {
      const height = (config.roofProfile === "shed" && sign < 0 ? rise - eave : eave) + .04;
      box(root, L, height, .09, 0, B + H - .04 + height / 2, sign * (W / 2 - .045), paint);
    }
    const gable = new THREE.Shape();
    gable.moveTo(-W / 2, 0); gable.lineTo(W / 2, 0);
    if (config.roofProfile === "gable") {
      gable.lineTo(W / 2, eave + .04); gable.lineTo(0, rise + .04);
    } else gable.lineTo(W / 2, rise - eave + .04);
    gable.lineTo(-W / 2, eave + .04);
    gable.closePath();
    for (const sign of [-1, 1]) {
      const endShape = new THREE.ExtrudeGeometry(gable, { depth: .055, bevelEnabled: false });
      if (sign < 0 && config.roofProfile === "shed") endShape.scale(-1, 1, 1);
      const cap = new THREE.Mesh(endShape, paint);
      cap.position.set(sign * (L / 2 - .055), B + H - .04, 0);
      cap.rotation.y = sign * Math.PI / 2;
      cap.name = "Closed roof end"; cap.castShadow = true; root.add(cap);
    }
    const ceiling = new THREE.Mesh(physicalPlane(L - .2, W - .16), white);
    ceiling.rotation.x = Math.PI / 2; ceiling.position.y = B + H - .085;
    root.add(ceiling);
  }
  if (config.canopy && config.doorStyle !== "none") {
    const sign = config.doorSide === "left" ? 1 : -1;
    const projection = (config.canopyDepthFt ?? 3.28) * .3048;
    const span = Math.min(L - .25, config.catalogId === "garden" || config.catalogId === "olive" ? L * .86 : 4.2);
    const center = THREE.MathUtils.clamp(doorX, -(L-span)/2, (L-span)/2);
    box(root, span, .10, projection, center, B + H - .12, sign * (W / 2 + projection / 2 - .08), roofMaterial);
    if (config.catalogId === "garden" || config.catalogId === "olive") {
      const post = config.catalogId === "garden" ? assets.pbr("wood/natural-oak") : frame;
      for (const side of [-1,1]) {
        const x = center + side * (span / 2 - .12);
        if (Math.abs(x - doorX) > doorW/2+.22)
          box(root,.095,B+H-.17,.095,x,(B+H-.17)/2,sign*(W/2+projection-.16),post);
      }
    }
  }
  if ((config.terraceFt ?? 0) > 0) {
    const depth = config.terraceFt! * .3048;
    box(root, depth, .14, W, L / 2 + depth / 2, F - .08, 0, floorMaterial);
    const pergola = config.catalogId === "terrace" ? white : frame;
    const shade = config.shade ?? "slats";
    const center = (L + depth) / 2;
    for (const side of ["left", "right"] as const) {
      const z = (side === "left" ? 1 : -1) * (W / 2 - .1);
      const screened = config.screens === side || config.screens === "both";
      if (shade !== "open" || screened) {
        box(root, .09, B + H - F, .09, L / 2 + depth - .05, (F + B + H) / 2, z, pergola);
      }
      if (shade !== "open") box(root, depth, .09, .09, center, B + H - .045, z, pergola);
      if (screened) {
        box(root, .06, 1.8, .06, L / 2 + .03, F + .9, z, pergola);
        for (let i = 0; i < 15; i++) {
          box(root, depth, .088, .025, center, F + .1 + i * .118, z, pergola);
        }
      }
    }
    if (config.catalogId === "terrace" && shade !== "open") {
      for (let i = 0; i < 16; i++)
        box(root,.055,.09,W - .2,L / 2 + depth - .05,F + .15 + i * .16,0,pergola);
    }
    if (shade === "solid") {
      box(root, depth, .07, W, center, B + H + .035, 0, roofMaterial);
    } else if (shade === "slats") {
      const count = Math.ceil(depth / .22);
      const spacing = depth / count;
      const angle = THREE.MathUtils.degToRad(config.slatAngle ?? 0);
      for (let i = 0; i < count; i++) {
        const x = L / 2 + (i + .5) * spacing;
        const blade = box(root, spacing * .88, .035, W, x, B + H + .11, 0, pergola);
        blade.rotation.z = angle;
      }
    }
  }
  if (config.solar && !config.cutaway) {
    const solarMat = new THREE.MeshStandardMaterial({ color: "#1d344c", metalness: .5, roughness: .2 });
    for (const x of [-L * .25, 0, L * .25]) {
      const panel = box(root, L * .20, .045, W * .7, x, B + H + .15, 0, solarMat); panel.rotation.x = -.12;
    }
  }
  if (includeInterior) root.add(buildInterior(config.layout, F, config, assets));
  // Static fittings and shell sections share one draw call per material.
  root.updateMatrixWorld(true);
  const batches = new Map<THREE.Material, THREE.Mesh[]>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (
      !mesh.isMesh ||
      (mesh as THREE.InstancedMesh).isInstancedMesh ||
      Array.isArray(mesh.material) ||
      mesh.material === glass
    )
      return;
    const list = batches.get(mesh.material) || [];
    list.push(mesh);
    batches.set(mesh.material, list);
  });
  const replaced = new Set<THREE.BufferGeometry>();
  const belongsToInterior = (object: THREE.Object3D) => {
    let parent: THREE.Object3D | null = object;
    while (parent) {
      if (parent.name === "Interior layout") return true;
      parent = parent.parent;
    }
    return false;
  };
  const belongsToCutawayWall = (object: THREE.Object3D) => {
    let parent: THREE.Object3D | null = object;
    while (parent) {
      if (parent.userData.cutawayWall) return true;
      parent = parent.parent;
    }
    return false;
  };
  batches.forEach((meshes, material) => {
    const batchMeshes = meshes.filter(
      (mesh) => !belongsToInterior(mesh) && !belongsToCutawayWall(mesh),
    );
    if (batchMeshes.length < 2) return;
    const parts = batchMeshes.map((mesh) => {
      const geometry = mesh.geometry.index
        ? mesh.geometry.toNonIndexed()
        : mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrixWorld);
      return geometry;
    });
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!merged) return;
    const combined = new THREE.Mesh(merged, material);
    combined.castShadow = batchMeshes.some((mesh) => mesh.castShadow);
    combined.receiveShadow = batchMeshes.some((mesh) => mesh.receiveShadow);
    root.add(combined);
    batchMeshes.forEach((mesh) => {
      replaced.add(mesh.geometry);
      mesh.removeFromParent();
    });
  });
  // A shared geometry can also remain in a single unbatched mesh.
  const retained = new Set<THREE.BufferGeometry>();
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh)
      retained.add((object as THREE.Mesh).geometry);
  });
  replaced.forEach((geometry) => {
    if (!retained.has(geometry)) geometry.dispose();
  });
  root.userData.paint = paint;
  return root;
}

function buildAssembly(config: StudioConfig, assets: StudioAssets) {
  if (["standard", "portable-office", "retail-kiosk"].includes(config.buildingType)) {
    const unit = buildContainerUnit(config, assets);
    unit.userData.paints = [unit.userData.paint];
    return unit;
  }

  const assembly = new THREE.Group();
  assembly.name = "Architectural container assembly";
  const moduleWidth = (config.widthFt ?? 8) * .3048;
  const mainLength = containerDimensions(config).length;
  const moduleHeight = config.highCube ? 2.896 : 2.591;
  const floorY = 0.32;
  const paints: THREE.MeshStandardMaterial[] = [];
  const unitConfig: StudioConfig = { ...config, containers: 1 };
  const addUnit = (
    size: 20 | 40,
    x: number,
    y: number,
    z: number,
    rotation = 0,
    overrides: Partial<StudioConfig> = {},
    openSides: ("left" | "right")[] = [],
  ) => {
    const unit = buildContainerUnit({ ...unitConfig, size, lengthFt: size === 20 && config.buildingType.startsWith("courtyard") ? undefined : config.lengthFt, ...overrides }, assets, false, { openSides, converted: true });
    unit.position.set(x, y, z);
    unit.rotation.y = rotation;
    assembly.add(unit);
    paints.push(unit.userData.paint);
    return unit;
  };
  const steel = new THREE.MeshStandardMaterial({ color: "#343b3d", roughness: 0.45, metalness: 0.72 });
  const timber = new THREE.MeshStandardMaterial({ color: "#987352", roughness: 0.78, metalness: 0.05 });
  const amber = new THREE.MeshStandardMaterial({ color: "#c88b32", roughness: 0.4, metalness: 0.7 });
  const concrete = new THREE.MeshStandardMaterial({ color: "#b6b6aa", roughness: 0.95 });
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, name?: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (name) mesh.name = name;
    assembly.add(mesh);
    return mesh;
  };

  if (config.catalogId === "courtyard") {
    addUnit(40, 0, 0, -6 * .3048, 0, { widthFt: 12 });
    for (const sign of [-1,1]) addUnit(20, sign * 15 * .3048, 0, 6 * .3048, -Math.PI / 2, { catalogId: undefined, layout: [], lengthFt: 12, widthFt: 10, doorPositionFt: .65 / .3048, doorSide: sign < 0 ? "right" : "left", windowSide: sign < 0 ? "left" : "right", windowPositionFt: -.6 / .3048, steps: false, canopy: false, terraceFt: 0 });
    addBox(20 * .3048, .10, 12 * .3048, 0, .12, 6 * .3048, timber, "Open courtyard deck");
    if (config.landscaping !== false) {
      // Keep the centre aisle and both wing entries clear.
      const x = -1.22, z = 1.78;
      addBox(1.35,.065,.68,x,.9,z,timber,"Patio table");
      for (const side of [-1,1]) {
        addBox(1.35,.07,.34,x,.61,z+side*.63,timber,"Patio bench");
        for (const dx of [-.51,.51]) {
          addBox(.06,.42,.26,x+dx,.375,z+side*.63,steel);
          addBox(.055,.71,.055,x+dx,.52,z+side*.23,steel);
        }
      }
    }
    assembly.add(buildInterior(config.layout, floorY, config, assets));
  } else if (config.buildingType === "courtyard-l" || config.buildingType === "courtyard-u") {
    const wingLength = 6.058;
    const backZ = -wingLength / 2;
    const wingZ = moduleWidth / 2;
    const wingX = mainLength / 2 - moduleWidth / 2;
    addUnit(config.size, 0, 0, backZ, 0, { doorPositionFt: config.doorPositionFt ?? 0 });
    addUnit(20, -wingX, 0, wingZ, Math.PI / 2, { doorPositionFt: 0, doorSide: "left", steps: false });
    if (config.buildingType === "courtyard-u") addUnit(20, wingX, 0, wingZ, Math.PI / 2, { doorPositionFt: 0, doorSide: "right", steps: false });
    const courtyardWidth = config.buildingType === "courtyard-u" ? mainLength - moduleWidth * 2 : mainLength - moduleWidth;
    const deckX = config.buildingType === "courtyard-u" ? 0 : moduleWidth / 2;
    addBox(courtyardWidth - 0.28, 0.09, wingLength - 0.36, deckX, 0.13, wingZ, timber, "Courtyard deck");
    const pergolaPosts = config.buildingType === "courtyard-u" ? [-courtyardWidth / 2 + 0.22, courtyardWidth / 2 - 0.22] : [moduleWidth / 2 + 0.2, mainLength / 2 - 0.24];
    for (const x of pergolaPosts) {
      for (const z of [-1.45, 3.65]) addBox(0.09, 2.35, 0.09, x, 1.2, z, timber);
    }
    for (let i = 0; i < 8; i++) addBox(courtyardWidth - 0.35, 0.07, 0.11, deckX, 2.34, -1.4 + i * 0.72, timber);
    assembly.add(buildInterior(config.layout, floorY, config, assets));
  } else if (config.buildingType === "stacked-office") {
    addUnit(config.size, 0, 0, 0, 0, { activeFloor: config.cutaway ? config.activeFloor : 0 });
    if (!config.cutaway) addUnit(config.size, 0, moduleHeight + .08, 0, 0, { activeFloor: 1, steps: false });
    const interior = buildInterior(config.layout, floorY, config, assets);
    if ((config.activeFloor ?? 0) === 1 && !config.cutaway) interior.position.y = moduleHeight + .08;
    assembly.add(interior);
    if (!config.cutaway) {
      const otherFloor = (config.activeFloor ?? 0) === 0 ? 1 : 0;
      const fitted = buildInterior(config.layout, floorY, { ...config, activeFloor: otherFloor }, assets);
      fitted.name = "Furnished additional storey";
      fitted.position.y = otherFloor * (moduleHeight + .08); assembly.add(fitted);
    }
    if (!config.cutaway) {
    const { x: landingX } = doorGeometry(config.doorStyle, mainLength, config.doorPositionFt);
    const balconySign = config.doorSide === "left" ? 1 : -1;
    const stairZ = balconySign * (moduleWidth / 2 + .65);
    const steps = 16, run = .28, top = moduleHeight + .08 + floorY;
    // Measure along the facade from the viewer's left, on either door side.
    const edge = Math.min(landingX * balconySign - 1.05, -mainLength / 2 + steps * run - .55);
    const far = Math.max(landingX * balconySign + 1.05, mainLength / 2 - .12);
    const stairX = edge - steps * run;
    const stairPosition = (step: number) => balconySign * (stairX + step * run);
    for (let i = 0; i < steps; i++) {
      const rise = ((i + 1) / steps) * top;
      addBox(.30, .08, 1.05, stairPosition(i + .5), rise - .04, stairZ, steel, "External stair tread");
      for (const side of [-.49,.49]) {
        addBox(.035, .92, .035, stairPosition(i + .5), rise + .46, stairZ + side, steel, "Stair baluster");
        const rail = addBox(Math.hypot(run, top / steps) + .02, .04, .04, stairPosition(i + .5), rise + .92, stairZ + side, steel, "Stair handrail");
        rail.rotation.z = balconySign * Math.atan2(top / steps, run);
      }
    }
    for (const side of [-.46,.46]) {
      const stringer = addBox(Math.hypot(steps * run, top), .12, .065, stairPosition(steps / 2), top / 2 - .10, stairZ + side, steel, "Stair stringer");
      stringer.rotation.z = balconySign * Math.atan2(top, steps * run);
    }
    const landingLength = far - edge;
    const center = balconySign * (edge + far) / 2;
    const railZ = balconySign * (moduleWidth / 2 + 1.19);
    addBox(landingLength, .12, 1.22, center, top - .06, stairZ, timber, "Upper floor entry landing");
    const bays = Math.ceil(landingLength / 1.25);
    for (let i = 0; i <= bays; i++) {
      const x = balconySign * (edge + landingLength * i / bays);
      addBox(.045, 1.02, .045, x, top + .51, railZ, steel);
      if ((i === 0 || i === bays || i % 3 === 0) && Math.abs(x - landingX) > .8)
        addBox(.07, top, .07, x, top / 2, railZ, steel);
    }
    for (const h of [.25,.5,.75,1.02]) {
      addBox(landingLength, .035, .035, center, top + h, railZ, steel, "Balcony guard rail");
      addBox(.035, .035, 1.19, balconySign * far, top + h, stairZ, steel, "Landing end guard rail");
    }
    }
  } else if (config.buildingType === "foldout-home") {
    addUnit(config.size, 0, 0, 0, 0, { doorStyle: "none", steps: false }, config.foldoutState === "expanded" ? ["left", "right"] : []);
    if (config.foldoutState === "expanded") {
      addUnit(config.size, 0, 0, -moduleWidth, 0, { doorStyle: "none", steps: false }, ["left"]);
      addUnit(config.size, 0, 0, moduleWidth, 0, { doorSide: "left" }, ["right"]);
      assembly.add(buildInterior(config.layout, floorY, config, assets));
      for (const x of [-mainLength / 2 + 0.8, mainLength / 2 - 0.8]) {
        for (const z of [-moduleWidth * 1.46, moduleWidth * 1.46]) {
          addBox(0.09, 0.27, 0.09, x, 0.16, z, steel, "Fold-out stabilizer");
          addBox(0.34, 0.05, 0.34, x, 0.025, z, concrete);
        }
      }
    } else {
      for (const z of [-moduleWidth / 2 - 0.075, moduleWidth / 2 + 0.075]) {
        addBox(mainLength - 0.34, moduleHeight - 0.34, 0.085, 0, 0.18 + (moduleHeight - 0.34) / 2, z, steel, "Locked fold-out facade panel");
        for (const x of [-mainLength * 0.34, 0, mainLength * 0.34]) addBox(0.08, moduleHeight - 0.55, 0.07, x, moduleHeight / 2 + 0.18, z + Math.sign(z) * 0.055, amber);
      }
    }
    for (const seamZ of [-moduleWidth / 2, moduleWidth / 2]) {
      for (let i = 0; i < 7; i++) {
        const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12), amber);
        hinge.position.set(-mainLength / 2 + 0.75 + i * ((mainLength - 1.5) / 6), 0.21, seamZ);
        hinge.rotation.z = Math.PI / 2;
        hinge.castShadow = true;
        assembly.add(hinge);
      }
    }
  }

  assembly.userData.paint = paints[0];
  assembly.userData.paints = paints;
  return assembly;
}

export function buildContainer(config: StudioConfig, assets: StudioAssets) {
  const root = buildAssembly(config, assets);
  if (config.landscaping !== false && config.catalogId) {
    const { length, width, floor } = containerDimensions(config);
    const entry = doorGeometry(config.doorStyle, length, config.doorPositionFt);
    const sign = config.doorSide === "left" ? 1 : -1;
    if (config.catalogId === "courtyard") {
      for (const side of [-1,1]) root.add(planter(side*2.38,.17,2.94,1.65));
    } else {
      for (const side of [-1,1]) {
        const x = side * (length / 2 - .46);
        if (Math.abs(x-entry.x) < entry.width/2 + .78) continue;
        if (config.buildingType === "stacked-office" && x * sign < 0) continue;
        root.add(planter(x,0,sign*(width/2+.55),side < 0 ? 1.48 : .98));
      }
      if ((config.terraceFt ?? 0) >= 4) root.add(planter(length/2+.62,floor-.01,-sign*(width/2-.58),1.25));
    }
  }
  return optimizeModel(root);
}

/** Change door transforms without rebuilding the shell or furniture. */
export function updateDoorState(root: THREE.Group, config: StudioConfig) {
  root.traverse((object) => {
    const motion = object.userData.doorMotion;
    if (!motion) return;
    if (motion.action === "interior") return;
    const value = (motion.action === "cargo" ? config.cargoOpen : motion.action === "rear" ? config.rearRollupOpen : config.sideDoorOpen) ? motion.open : motion.closed;
    if (motion.property === "rotationY") object.rotation.y = value;
    else if (motion.property === "scaleY") object.scale.y = value;
    else object.position.x = value;
  });
  root.updateMatrixWorld(true);
}

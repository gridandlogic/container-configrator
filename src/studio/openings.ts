import type { Side, StudioConfig } from "./config";
import { bedroomOpening, configuredDesign, roomZones } from "./catalog";
import { blocksEntry, footprint, doorGeometry, windowPosition } from "./layout";

import { entryForConfig, layoutDimensions, WINDOWS } from "./config";

export function fitEntry(config: StudioConfig) {
  const { length } = layoutDimensions(config);
  const entry = entryForConfig(config);
  if (!entry) return config.doorPositionFt;
  const { limit, x } = doorGeometry(config.doorStyle, length, config.doorPositionFt);
  const design = configuredDesign(config);
  const partitions: number[] = [];
  if (design) for (let floor = 0; floor < design.floors; floor++) {
    for (const room of roomZones(design, floor as 0 | 1)) {
      if (room.name.includes("Bedroom")) partitions.push(bedroomOpening(room, design).x);
    }
  }
  for (let i = 0; i <= Math.ceil(length / .025); i++) {
    for (const offset of i ? [-i, i] : [0]) {
      const candidate = x + offset * .025;
      if (Math.abs(candidate) > limit || partitions.some(wall => Math.abs(wall - candidate) < entry.width / 2 + .12)) continue;
      entry.x = candidate;
      if (!config.layout.some(item => blocksEntry(item, length, entry))) return candidate / .3048;
    }
  }
  return null;
}

export interface FacadeWindow { x: number; width: number; side: Side; privacy?: boolean; }
/** Shared by the floor plan and model, in world X coordinates. */
export function facadeWindows(config: StudioConfig, length: number): FacadeWindow[] {
  if (config.windowStyle === "none") return [];
  const sides: Side[] = config.windowSide === "both" ? ["left", "right"] : [config.windowSide];
  const design = configuredDesign(config);
  const result: FacadeWindow[] = [];
  const { x: doorX, width: doorWidth } = doorGeometry(config.doorStyle, length, config.doorPositionFt);
  const style = WINDOWS.find(w => w.id === config.windowStyle)!;
  const depth = layoutDimensions(config).width;
  const furniture = config.layout.filter(item => (item.floor ?? 0) === (config.activeFloor ?? 0));
  const zones = design ? roomZones(design, config.activeFloor ?? 0) : [];
  const add = (x: number, width: number, side: Side, privacy = false) => {
    const sign = side === "left" ? 1 : -1;
    const margin = length / 2 - .22;
    let spans = [[-margin, margin]];
    function exclude(center: number, size: number) {
      const lo = center - size / 2 - .14, hi = center + size / 2 + .14;
      spans = spans.flatMap(([a,b]) => [[a, Math.min(b,lo)], [Math.max(a,hi), b]]).filter(([a,b]) => b > a);
    }
    if (config.doorStyle !== "none" && config.doorSide === side) exclude(doorX, doorWidth + .06);
    for (const existing of result) if (existing.side === side) exclude(existing.x, existing.width);
    if (design && design.id !== "courtyard") {
      for (const room of zones) if (room.name.includes("Bedroom")) exclude(bedroomOpening(room, design).x, .12);
      for (const item of furniture) {
        const size = footprint(item);
        if (depth / 2 - sign * item.z - size.depth / 2 > .32) continue;
        if (item.kind === "bathroom" && privacy) continue;
        if (["storage","bathroom","kitchenette","partition","tv-console"].includes(item.kind)) exclude(item.x, size.width);
      }
    }
    const desired = privacy ? width : Math.min(width, style.w);
    let best: FacadeWindow | undefined;
    let cost = Infinity;
    for (const [a,b] of spans) {
      const fitted = Math.min(desired, b-a);
      if (fitted < .45) continue;
      const center = Math.max(a + fitted/2, Math.min(b - fitted/2, x));
      const distance = Math.abs(center - x);
      if (privacy && distance > .1 || config.windowPositionFt === undefined && distance > 1.1) continue;
      const score = distance + (desired - fitted) * .65;
      if (score < cost) {
        cost = score;
        best = { x: center, width: fitted, side, privacy };
      }
    }
    if (best) result.push(best);
  };
  if (design?.id === "courtyard" && config.windowPositionFt === undefined) {
    // The two bedroom wings meet the front wall outside the central deck.
    if (sides.includes("left")) add(1.46, 1.52, "left");
    if (sides.includes("right")) {
      add(-2.5, 1.72, "right");
      add(4.23, 1.65, "right");
    }
  } else if (design && config.windowPositionFt === undefined) {
    for (const zone of zones) {
      if (zone.name.includes("Bedroom") || zone.name === "Sleeping alcove") {
        if (sides.includes("right")) add(zone.x, Math.min(1.65, zone.w - .5), "right");
        if (sides.includes("left") && zone.w > 2.6) add(zone.x + zone.w / 2 - .48, .65, "left");
      } else if (zone.name === "Living / dining") {
        if (sides.includes("right") && ["terrace","cedar-home","gabled-studio","garden","family"].includes(design.id)) {
          const dining = furniture.find(item => item.kind === "dining-table");
          add(dining?.x ?? zone.x + zone.w / 2 - .65, 1.55, "right");
        }
        if (sides.includes("right")) add(furniture.find(item => item.kind === "sofa")?.x ?? zone.x, Math.min(1.83, zone.w * .5), "right");
      } else if (zone.name === "Washroom") {
        const side = design.use === "Home" ? "left" : "right";
        if (sides.includes(side)) add(zone.x, .55, side, true);
      } else if (zone.name.includes("workspace") || zone.name.includes("Office")) {
        const desks = furniture.filter(item => item.kind === "desk");
        if (sides.includes("right")) for (const desk of desks) add(desk.x, 1.38, "right");
        if (sides.includes("left")) {
          // One bay on each side of the entrance, centred on usable wall spans.
          const start = zone.x - zone.w / 2;
          const end = zone.x + zone.w / 2;
          add((start + doorX - doorWidth / 2) / 2, 2.38, "left");
          add((end + doorX + doorWidth / 2) / 2, 2.38, "left");
        }
      }
    }
  } else {
    const widths: Record<string, number> = { small: .61, medium: 1.22, picture: 1.83, horizontal: 1.83, "full-height": .914, glass: 2.438 };
    for (const side of sides) add(windowPosition(length, config.layout, config.windowPositionFt), Math.min(widths[config.windowStyle] ?? 1.22, length * .32), side);
  }
  return result;
}

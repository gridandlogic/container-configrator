import type { Object3D } from "three";
import type { StudioConfig } from "./config";

type Action = "side" | "rear" | "cargo" | "interior";
interface Motion {
  property: "rotationY" | "scaleY" | "x" | "z";
  closed: number;
  open: number;
}
interface Part {
  object: Object3D;
  motion: Motion;
}
interface Door {
  action: Action;
  parts: Part[];
  progress: number;
  target: number;
  time: number;
}

function isOpen(action: Action, config: StudioConfig) {
  if (action === "rear") return config.rearRollupOpen;
  if (action === "cargo") return config.cargoOpen;
  return action === "side" && config.sideDoorOpen;
}

export class DoorAnimator {
  private doors = new Map<Object3D, Door>();
  private active = new Set<Door>();

  constructor(root: Object3D, config: StudioConfig) {
    root.traverse(object => {
      const action = object.userData.doorAction as Action | undefined;
      if (!action) return;
      const parts: Part[] = [];
      object.traverse(child => {
        if (child.userData.doorMotion) parts.push({ object: child, motion: child.userData.doorMotion });
      });
      const progress = Number(isOpen(action, config));
      if (parts.length) this.doors.set(object, { action, parts, progress, target: progress, time: 0 });
    });
  }

  private set(door: Door, target: number) {
    if (door.target === target) return;
    door.target = target;
    door.time = performance.now();
    this.active.add(door);
  }

  tap(object: Object3D) {
    const door = this.doors.get(object);
    if (!door) return;
    const peers = [...this.doors.values()].filter(other => other.action === door.action);
    if (door.action !== "interior" && peers.length === 1) return door.action;
    this.set(door, 1 - door.target);
  }

  sync(previous: StudioConfig, next: StudioConfig) {
    for (const door of this.doors.values()) {
      if (isOpen(door.action, previous) !== isOpen(door.action, next))
        this.set(door, Number(isOpen(door.action, next)));
    }
  }

  update(now: number) {
    if (!this.active.size) return false;
    for (const door of this.active) {
      const duration = door.parts.some(part => part.motion.property === "scaleY") ? 980 : 620;
      const step = Math.max(0, now - door.time) / duration;
      door.time = now;
      const t = door.progress = door.target ? Math.min(1, door.progress + step) : Math.max(0, door.progress - step);
      const smooth = t * t * (3 - 2 * t);
      for (const { object, motion } of door.parts) {
        const value = motion.closed + (motion.open - motion.closed) * smooth;
        if (motion.property === "rotationY") object.rotation.y = value;
        else if (motion.property === "scaleY") object.scale.y = value;
        else object.position[motion.property] = value;
      }
      if (t === door.target) this.active.delete(door);
    }
    return true;
  }
}

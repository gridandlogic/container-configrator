import { useState } from "react";
import { BUILDING_LABELS, dimensions, StudioConfig } from "./config";
import { CATALOG } from "./catalog";

const palettes = [
  { name: "Dune", color: "#ded2ba", frameColor: "#594a39", roofColor: "#94775b", floor: "natural-oak", walls: "white", cladding: "panel" },
  { name: "Grove", color: "#526657", frameColor: "#24352b", roofColor: "#303e36", floor: "warm-wood", walls: "wood", cladding: "steel" },
  { name: "Frost", color: "#ebece7", frameColor: "#536471", roofColor: "#9eacb2", floor: "light-oak", walls: "white-steel", cladding: "steel" },
  { name: "Carbon", color: "#303539", frameColor: "#171a1b", roofColor: "#51575a", floor: "dark-walnut", walls: "concrete", cladding: "panel" },
] as const;

function summary(c: StudioConfig) {
  const { length, width } = dimensions(c);
  const feet = (m: number) => Math.round(m / .3048);
  return [
    CATALOG.find(item => item.id === c.catalogId)?.name ?? BUILDING_LABELS[c.buildingType],
    feet(length) + " × " + feet(width) + " ft",
    c.cladding ?? "steel",
    c.color,
    c.roofProfile ?? "flat",
    c.floor.replaceAll("-", " "),
    c.walls.replaceAll("-", " "),
    c.terraceFt ? c.terraceFt + " ft · " + (c.shade ?? "slats") : "None",
    c.terraceFt ? c.screens ?? "none" : "—",
    c.solar ? "Yes" : "No",
    c.layout.length,
  ];
}

interface Props {
  config: StudioConfig;
  onApply: (patch: Partial<StudioConfig>) => void;
  onRestore: (config: StudioConfig) => void;
}

export default function DesignTray({ config, onApply, onRestore }: Props) {
  const [pinned, setPinned] = useState<StudioConfig>();
  const current = summary(config);
  const saved = pinned && summary(pinned);
  return <section className="design-tray" aria-label="Finish collections and comparison">
    <div className="tray-title">
      <strong>Finish collections</strong>
      <button onClick={() => setPinned(pinned ? undefined : config)}>{pinned ? "Clear comparison" : "Pin to compare"}</button>
    </div>
    <div className="tray-palettes">
      {palettes.map(({ name, ...patch }) => <button key={name}
        aria-pressed={Object.entries(patch).every(([key, value]) => config[key as keyof StudioConfig] === value)}
        title={[patch.cladding, patch.floor, patch.walls].join(" · ")}
        onClick={() => onApply(patch)}>
        <span aria-hidden="true">{[patch.color, patch.roofColor, patch.frameColor].map(color => <i key={color} style={{background: color}}/>)}</span>
        {name}
      </button>)}
    </div>
    {pinned && saved && <>
      <table aria-label="Compare designs">
        <thead><tr><th>Details</th><th>Current</th><th>Pinned</th></tr></thead>
        <tbody>{["Design","Size","Cladding","Colour","Roof","Floor","Walls","Terrace","Screens","Solar","Items"].map((label, i) =>
          <tr key={label} className={current[i] !== saved[i] ? "differs" : ""}>
            <th scope="row">{label}</th><td>{current[i]}</td><td>{saved[i]}</td>
          </tr>)}</tbody>
      </table>
      <button className="tray-swap" onClick={() => {
        setPinned(config);
        onRestore(pinned);
      }}>Swap current and pinned designs</button>
    </>}
  </section>;
}

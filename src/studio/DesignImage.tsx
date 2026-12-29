import type { CatalogDesign } from "./catalog";

// Each contact sheet has three columns. Keep tile positions independent of catalog sorting.
const sheets = {
  Home: ["cedar-home", "terrace", "family", "duplex-four", "duplex-three", "gabled-studio", "garden", "courtyard"],
  Office: ["mint", "cedar-office", "glazed", "olive", "office-hub", "charcoal", "gabled-office", "twin", "field"],
};

export function DesignImage({ design }: { design: CatalogDesign }) {
  const tile = sheets[design.use].indexOf(design.id);
  const source = design.use === "Home" ? "/homes.png" : "/offices.png";
  return <span className="design-image" role="img" aria-label={design.name + " concept"}>
    <span style={{
      backgroundImage: "url(" + source + ")",
      backgroundPosition: (tile % 3) * 50 + "% " + Math.floor(tile / 3) * 50 + "%",
    }}/>
  </span>;
}

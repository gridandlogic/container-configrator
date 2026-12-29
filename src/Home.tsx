import { DesignImage } from "./studio/DesignImage";
import { useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { CATALOG } from "./studio/catalog";
import { FLOORS, type FloorFinish } from "./studio/config";
import "./home.css";

const designs = [...CATALOG].sort((a,b) => a.use.localeCompare(b.use));

export default function Home() {
  const [filter, setFilter] = useState("All");
  const [floor, setFloor] = useState<FloorFinish>("natural-oak");
  const visible = designs.filter(d => filter === "All" || d.use === filter);

  return <main className="collection-home">
    <header><a className="wordmark" href="./">Grid &amp; Logic</a>
      <nav><a href="#collection">Collection</a><a href="#materials">Materials</a></nav>
      <a className="action" href="?studio">Open studio <ArrowUpRight/></a>
    </header>
    <section className="house-hero">
      <div><h1>Space to live.<br/><em>Room to grow.</em></h1>
        <p>Explore modular homes and offices. Choose a floor plan, then make it yours in 3D.</p>
        <a className="action" href="#collection">Explore collection <ArrowDown/></a>
      </div>
      <a className="concept-home" href="?studio=family&view=exterior">
        <img src="/family-concept.png" alt="Graphite steel family home with three picture windows and a glass entry"/>
        <span>Explore the two-bedroom concept ↗</span>
      </a>
    </section>
    <section id="collection">
      <h2>The container collection</h2>
      <div className="filters">{["All","Home","Office"].map(value =>
        <button key={value} aria-pressed={value === filter} onClick={() => setFilter(value)}>{value === "All" ? "All designs" : value + "s"}</button>)}
        <small aria-live="polite">{visible.length + Number(filter !== "Office")} designs</small>
      </div>
      <div className="houses">
        {filter !== "Office" && <a href="/home-40x12.html">
          <img className="design-image" src="/zaka/terrace.png" alt="Cedar terrace home with external stairs"/>
          <strong>Two Storey Terrace Home<ArrowUpRight/></strong>
          <small>40 × 12 ft · Two floors · Cedar</small>
        </a>}
        {designs.map(d =>
        <a key={d.id} hidden={!visible.includes(d)} href={"?studio=" + d.id + "&view=exterior&floor=" + floor}>
          <DesignImage design={d}/>
          <strong>{d.name}<ArrowUpRight/></strong>
          <small>{d.length} × {d.width} ft · {d.floors === 2 ? "Two floors" : "Single floor"} · {d.cladding === "cedar" ? "Cedar" : d.cladding === "panel" ? "Insulated panels" : "Steel"}</small>
        </a>)}</div>
    </section>
    <section id="materials"><h2>Choose your flooring</h2>
      <p>Choose a floor for a studio layout. The two-storey terrace home has its own finishes.</p>
      <div>{FLOORS.map(f => <button key={f.id} aria-pressed={floor === f.id} onClick={() => setFloor(f.id)}>
        <img loading="lazy" src={"/container-configurator/textures/wood/" + f.id + "/preview.webp"} alt=""/>
        {f.name}{floor === f.id && " ✓"}</button>)}</div>
      <a className="action" href="#collection">Choose a design ↑</a>
    </section>
    <footer><a className="wordmark" href="./">Grid &amp; Logic</a><a href="?studio">Open studio ↗</a></footer>
  </main>;
}

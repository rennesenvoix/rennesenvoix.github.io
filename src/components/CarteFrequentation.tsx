import { useLayoutEffect, useRef, useState } from "react";
import { Download, FileText, MapPin, Minus, Plus, RotateCcw } from "lucide-react";
import completeMap from "@/assets/bourgogne-franche-comte-postcodes.svg?raw";

import regionalMap from "@/assets/franche-comte-postcodes.svg?raw";

function prepareMap(map: string, showCommunities = true) {
if (!showCommunities) {
  map = map.replace(/<path class="(?:loue-lison|val-amour|coeur-du-jura)-border"[^>]*\/>/g, "");
  map = map.replace(/Les contours renforcés indiquent[^<]+/, "Les contours renforcés indiquent les départements.");
}
const initial = map.match(/viewBox="([^"]+)"/)![1].split(/\s+/).map(Number);
const [left, top, width, height] = initial;
const minZoom = 1;
const maxZoom = 12;
// Les traits gardent leur épaisseur à l’écran, quelle que soit l’échelle.
const marker = map.match(/<circle class="map-marker-outer rennes-marker-outer" cx="([^"]+)" cy="([^"]+)"/);
if (!marker) throw new Error("Repère de Rennes-sur-Loue absent de la carte");
const markerX = Number(marker[1]);
const markerY = Number(marker[2]);
const mapContent = { __html: map
  .replace(/^<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "")
  .replace(/<g class="map-marker" aria-label="Rennes-sur-Loue">[\s\S]*?<\/g>/, "")
  .replace(/<path\b/g, '<path vector-effect="non-scaling-stroke"')
};

return { left, top, width, height, minZoom, maxZoom, markerX, markerY, mapContent };
}
const maps = { complete: prepareMap(completeMap, false), regional: prepareMap(regionalMap) };

type LegendSection = { title: string; entries: { label: string; value: string }[] };

export function CarteFrequentation({ regionOnly = false, hiddenCommunities = [], showRennes = true, legendSections = [] }: { regionOnly?: boolean; hiddenCommunities?: string[]; showRennes?: boolean; legendSections?: LegendSection[] }) {
  const { left, top, width, height, minZoom, maxZoom, markerX, markerY, mapContent } = maps[regionOnly ? "regional" : "complete"];
  const container = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [baseScale, setBaseScale] = useState(1);
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const updateScale = () => {
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / width, rect.height / height);
      if (scale > 0) setBaseScale(scale);
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [width, height]);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [view, setView] = useState({ x: left, y: top, zoom: 1 });
  const zoom = (factor: number) => setView(previous => {
    const next = Math.min(maxZoom, Math.max(minZoom, previous.zoom * factor));
    return constrain(previous.x + width / previous.zoom / 2 - width / next / 2, previous.y + height / previous.zoom / 2 - height / next / 2, next);
  });
  function constrain(x: number, y: number, scale: number) {
    if (scale <= 1) return { x: left + (width - width / scale) / 2, y: top + (height - height / scale) / 2, zoom: scale };
    return { x: Math.max(left, Math.min(left + width - width / scale, x)), y: Math.max(top, Math.min(top + height - height / scale, y)), zoom: scale };
  }
  function exportedSvg() {
    const svg = svgRef.current;
    if (!svg) return null;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    const visibleWidth = width / view.zoom;
    const visibleHeight = height / view.zoom;
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const unit = 1 / (baseScale * view.zoom);
    const legendWidth = 300 * unit;
    const { width: renderedWidth, height: renderedHeight } = svg.getBoundingClientRect();
    copy.setAttribute("viewBox", `${view.x} ${view.y} ${visibleWidth + legendWidth} ${visibleHeight}`);
    copy.setAttribute("width", String(Math.round(renderedWidth + legendWidth / unit)));
    copy.setAttribute("height", String(Math.round(renderedHeight)));
    copy.querySelectorAll("title").forEach(title => title.remove());
    hiddenCommunities.forEach(id => copy.querySelectorAll(`.${id}-border`).forEach(path => path.remove()));
    const namespace = "http://www.w3.org/2000/svg";
    const create = (name: string, attributes: Record<string, string>) => {
      const element = document.createElementNS(namespace, name);
      Object.entries(attributes).forEach(([attribute, value]) => element.setAttribute(attribute, value));
      return element;
    };
    const legend = create("g", { "aria-label": "Légende de la carte exportée" });
    const legendX = view.x + visibleWidth;
    let cursorY = view.y + 24 * unit;
    const text = (content: string, x: number, y: number, options: Record<string, string> = {}) => {
      const label = create("text", { x: String(x), y: String(y), fill: "#211c2b", "font-family": "sans-serif", "font-size": String(11 * unit), ...options });
      content.split("\n").forEach((line, index) => {
        const span = create("tspan", { x: String(x), dy: index === 0 ? "0" : String(14 * unit) });
        span.textContent = line;
        label.append(span);
      });
      legend.append(label);
      return content.split("\n").length;
    };
    text("Légende", legendX + 14 * unit, cursorY, { "font-size": String(12 * unit), "font-weight": "700" });
    cursorY += 20 * unit;
    const communities = [
      { id: "loue-lison", label: "CC Loue-Lison", color: "hsl(145 63% 35%)" },
      { id: "val-amour", label: "CC du Val d’Amour", color: "hsl(205 85% 40%)" },
      { id: "coeur-du-jura", label: "CC Cœur du Jura", color: "hsl(25 90% 45%)" },
    ];
    if (regionOnly) communities.filter(community => !hiddenCommunities.includes(community.id)).forEach(community => {
      const line = create("path", { d: `M ${legendX + 14 * unit} ${cursorY - 4 * unit} H ${legendX + 38 * unit}`, stroke: community.color, "stroke-width": String(3.3 * unit), "stroke-linecap": "round" });
      legend.append(line);
      text(community.label, legendX + 46 * unit, cursorY);
      cursorY += 22 * unit;
    });
    if (showRennes) {
      const pin = create("circle", { cx: String(legendX + 26 * unit), cy: String(cursorY - 5 * unit), r: String(5 * unit), fill: "hsl(6 78% 57%)", stroke: "white", "stroke-width": String(1.8 * unit) });
      legend.append(pin);
      text("Rennes-sur-Loue", legendX + 46 * unit, cursorY);
      cursorY += 22 * unit;
    }
    legendSections.forEach(section => {
      cursorY += 8 * unit;
      text(section.title, legendX + 14 * unit, cursorY, { "font-size": String(10 * unit), "font-weight": "700" });
      cursorY += 18 * unit;
      section.entries.forEach(entry => {
        const lines = text(entry.label, legendX + 14 * unit, cursorY);
        const value = create("text", { x: String(legendX + legendWidth - 14 * unit), y: String(cursorY), fill: "#211c2b", "font-family": "sans-serif", "font-size": String(11 * unit), "font-weight": "700", "text-anchor": "end" });
        value.textContent = entry.value;
        legend.append(value);
        cursorY += (lines * 14 + 4) * unit;
      });
    });
    copy.append(legend);
    return new XMLSerializer().serializeToString(copy);
  }
  function downloadPng() {
    const source = exportedSvg();
    const svg = svgRef.current;
    if (!source || !svg) return;
    const { width: renderedWidth, height: renderedHeight } = svg.getBoundingClientRect();
    const scale = 3;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((renderedWidth + 300) * scale);
    canvas.height = Math.round(renderedHeight * scale);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    image.onload = () => {
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => {
        if (!blob) return;
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = `frequentation-rennes-en-voix-${regionOnly ? "franche-comte" : "france"}.png`;
        link.click();
        URL.revokeObjectURL(downloadUrl);
      }, "image/png");
    };
    image.src = url;
  }
  function printPdf() {
    const source = exportedSvg();
    if (!source) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.opener = null;
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Carte de fréquentation — Rennes en Voix</title><style>@page { size: landscape; margin: 12mm; } body { margin: 0; font-family: sans-serif; color: #211c2b; } h1 { font-size: 15pt; margin: 0 0 8mm; } svg { display: block; width: 100%; height: auto; max-height: 175mm; }</style></head><body><h1>Fréquentation Rennes en Voix 2026</h1>${source}<script>window.addEventListener('load', () => window.print())</script></body></html>`);
    printWindow.document.close();
  }
  const button = "inline-flex h-11 w-11 items-center justify-center rounded-md border border-border bg-background/95 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple disabled:opacity-40";
  return <>
    <div className="absolute left-3 top-3 z-10 flex gap-1" role="group" aria-label="Exporter la carte affichée">
      <button type="button" className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-background/95 px-3 text-xs font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple" onClick={downloadPng}>
        <Download size={16} /> PNG
      </button>
      <button type="button" className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-background/95 px-3 text-xs font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple" onClick={printPdf}>
        <FileText size={16} /> PDF
      </button>
    </div>
    <div className="absolute right-3 top-3 z-10 flex gap-1" role="group" aria-label="Zoom de la carte">
      <button type="button" className={button} aria-label="Agrandir la carte" disabled={view.zoom >= maxZoom} onClick={() => zoom(1.5)}><Plus size={18} /></button>
      <button type="button" className={button} aria-label="Réduire la carte" disabled={view.zoom <= minZoom} onClick={() => zoom(1 / 1.5)}><Minus size={18} /></button>
      <button type="button" className={button} aria-label="Réinitialiser la carte" onClick={() => setView({ x: left, y: top, zoom: 1 })}><RotateCcw size={18} /></button>
    </div>
    <div ref={container} role="group" aria-label={`Carte de fréquentation. ${regionOnly ? "Contours vert : Loue-Lison ; bleu : Val d’Amour ; orange : Cœur du Jura. " : ""}Utilisez les boutons pour zoomer, puis faites glisser la carte ou utilisez les flèches du clavier.}`}
      tabIndex={0}
      className="attendance-map-graphic mx-auto w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple"
      style={{ touchAction: view.zoom > 1 ? "none" : "pan-y", cursor: view.zoom > 1 ? "grab" : "default" }}
      onPointerDown={event => {
        if (view.zoom <= 1 || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={event => {
        const previous = drag.current;
        const matrix = container.current?.querySelector("svg")?.getScreenCTM();
        if (!previous || previous.id !== event.pointerId || !matrix) return;
        const dx = (event.clientX - previous.x) / matrix.a;
        const dy = (event.clientY - previous.y) / matrix.d;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        setView(v => constrain(v.x - dx, v.y - dy, v.zoom));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={event => {
        const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const direction = directions[event.key];
        if (!direction || view.zoom <= 1) return;
        event.preventDefault();
        setView(v => constrain(v.x + direction[0] * width / v.zoom / 10, v.y + direction[1] * height / v.zoom / 10, v.zoom));
      }}
    >
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`${view.x} ${view.y} ${width / view.zoom} ${height / view.zoom}`}
        role="img"
        aria-labelledby="title description"
      >
        <g className={[
          hiddenCommunities.includes("loue-lison") ? "[&_.loue-lison-border]:hidden" : "",
          hiddenCommunities.includes("val-amour") ? "[&_.val-amour-border]:hidden" : "",
          hiddenCommunities.includes("coeur-du-jura") ? "[&_.coeur-du-jura-border]:hidden" : "",
        ].join(" ")} dangerouslySetInnerHTML={mapContent} />
        {showRennes && <g aria-label="Rennes-sur-Loue" transform={`translate(${markerX} ${markerY}) scale(${1.25 / (baseScale * view.zoom)})`}>
          <title>Rennes-sur-Loue</title>
          <MapPin x={-12} y={-22} width={24} height={24} fill="hsl(6 78% 57%)" stroke="white" strokeWidth={1.8} />
        </g>}

      </svg>
    </div>
  </>;
}

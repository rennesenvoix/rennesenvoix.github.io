import { MapPin } from "lucide-react";
import attendanceSource from "@/data/frequentation-2026.json?raw";
import { useEffect, useState } from "react";
import { BonhommeDecoratif } from "@/components/BonhommeDecoratif";
import brushHero1 from "@/assets/brush-hero1.png";
import { CarteFrequentation } from "@/components/CarteFrequentation";
import { PiedDePage } from "@/components/PiedDePage";
import { Entete } from "@/components/Entete";

const attendance: { entries: { postcode: string; visitors: number }[] } = JSON.parse(attendanceSource);
const totalVisitors = attendance.entries.reduce((sum, entry) => sum + entry.visitors, 0);
const departmentAttendance = [["25", "Doubs"], ["39", "Jura"], ["70", "Haute-Saône"]].map(([code, name]) => [
  name, attendance.entries.filter(entry => entry.postcode.startsWith(code)).reduce((sum, entry) => sum + entry.visitors, 0),
] as const);
const otherDepartmentsTotal = totalVisitors - departmentAttendance.reduce((sum, [, visitors]) => sum + visitors, 0);
const percent = (visitors: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format((visitors / totalVisitors) * 100);

const Frequentation = () => {
  const [regionOnly, setRegionOnly] = useState(true);
  const [showRennes, setShowRennes] = useState(true);
  const [hiddenCommunities, setHiddenCommunities] = useState<string[]>([]);
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previous = existing?.getAttribute("content");
    const meta = existing ?? document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    if (!existing) document.head.appendChild(meta);
    return () => {
      if (!existing) meta.remove();
      else if (previous === null) meta.removeAttribute("content");
      else if (previous !== undefined) meta.content = previous;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
    <Entete />
    <main className="relative flex-1 overflow-hidden pt-16 md:pt-20">
      <img src={brushHero1} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15" />
      <div className="container-wide relative pb-20 pt-6 md:pb-28 md:pt-10">
        <span className="mb-4 block h-2 w-24 rounded-full bg-festival-blue" aria-hidden="true" />
        <div className="flex items-center justify-between gap-6">
              <h1 className="text-headline">D’où viennent nos festivaliers ?</h1>
              <BonhommeDecoratif emplacement={2} miroir />
            </div>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-foreground/80">
          Cette carte présente la France continentale, sans la Corse, avec les limites de toutes les régions. Les limites départementales et le découpage par code postal apparaissent dans les départements avec des données de fréquentation, ainsi que dans le Territoire de Belfort. Au total, {totalVisitors} visiteurs figurent dans les données initiales, toutes provenances confondues.
        </p>

        <section className="mx-auto mt-14 max-w-5xl rounded-2xl border border-border bg-card/90 p-4 shadow-lg sm:p-8" aria-labelledby="map-title">
          <div>
            <div>
              <h2 id="map-title" className="font-display text-2xl font-bold">Fréquentation par codes postaux en 2026</h2>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Périmètre de la carte">
            {[{ label: "Carte complète", regional: false }, { label: "Franche-Comté", regional: true }].map(option => (
              <button key={option.label} type="button" aria-pressed={regionOnly === option.regional}
                onClick={() => setRegionOnly(option.regional)}
                className={`min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple ${regionOnly === option.regional ? "border-festival-purple bg-festival-purple text-white" : "border-border bg-background hover:bg-muted"}`}>
                {option.label}
              </button>
            ))}
          </div>
          <div className="attendance-map-layout mt-5">
            <div className="attendance-map-panel relative overflow-hidden rounded-xl">
              <CarteFrequentation
                key={regionOnly ? "regional" : "complete"}
                regionOnly={regionOnly}
                hiddenCommunities={hiddenCommunities}
                showRennes={showRennes}
                legendSections={[
                  { title: "Franche-Comté", entries: departmentAttendance.map(([label, visitors]) => ({ label, value: `${percent(visitors)} %` })) },
                  { title: "Autres", entries: [{ label: "Bourgogne, Auvergne-Rhône-Alpes,\nÎle-de-France, Grand Est, Pays-Bas,\nSuisse, Allemagne…", value: `${percent(otherDepartmentsTotal)} %` }] },
                ]}
              />
            </div>
            <aside className="attendance-map-legend rounded-xl border border-border bg-background/70 p-4" aria-label="Légende de la carte">
              <p className="text-label">Légende</p>
              <div className="mt-3 space-y-2 text-xs">
                {[
                  { id: "loue-lison", label: "CC Loue-Lison", color: "hsl(145 63% 35%)" },
                  { id: "val-amour", label: "CC du Val d’Amour", color: "hsl(205 85% 40%)" },
                  { id: "coeur-du-jura", label: "CC Cœur du Jura", color: "hsl(25 90% 45%)" },
                ].map(community => (
                  <label key={community.id} className={`flex min-h-11 items-center gap-2 ${regionOnly ? "cursor-pointer" : ""}`}>
                    {regionOnly && <input
                      type="checkbox"
                      checked={!hiddenCommunities.includes(community.id)}
                      onChange={event => {
                        const checked = event.target.checked;
                        setHiddenCommunities(previous => checked
                          ? previous.filter(id => id !== community.id)
                          : [...previous, community.id]);
                      }}
                      className="h-4 w-4 shrink-0 accent-festival-purple focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple"
                    />}
                    <svg className="h-3 w-8 shrink-0" viewBox="0 0 32 12" aria-hidden="true"><path d="M1 6H31" stroke={community.color} strokeWidth="3.3" strokeLinecap="round" /></svg>
                    {community.label}
                  </label>
                ))}
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={showRennes} onChange={event => setShowRennes(event.target.checked)}
                    className="h-4 w-4 shrink-0 accent-festival-purple focus-visible:outline focus-visible:outline-2 focus-visible:outline-festival-purple" />
                  <MapPin className="h-6 w-8 shrink-0 fill-festival-red stroke-white" strokeWidth={1.8} aria-hidden="true" />
                  Rennes-sur-Loue
                </label>
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-label">Franche-Comté</p>
                <ul className="mt-3 space-y-1.5 text-xs leading-snug">
                  {departmentAttendance.map(([department, visitors]) => (
                    <li key={department} className="flex items-baseline justify-between gap-2">
                      <span>{department}</span>
                      <span className="shrink-0 font-bold">{percent(visitors)} %</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <p className="text-label">Autres</p>
                <div className="mt-3 flex items-baseline justify-between gap-2 text-xs leading-snug">
                  <span>Bourgogne, Auvergne-Rhône-Alpes, Île-de-France, Grand Est, Pays-Bas, Suisse, Allemagne…</span>
                  <span className="shrink-0 font-bold">{percent(otherDepartmentsTotal)} %</span>
                </div>
              </div>
            </aside>
          </div>

          <div className="mt-5 border-t border-border pt-4 text-center text-xs text-foreground/70">
            <p className="font-semibold text-foreground/75">Sources de données</p>
            <p className="mt-1">
              Codes postaux : <a className="underline underline-offset-2 hover:text-foreground" href="https://www.data.gouv.fr/datasets/codes-postaux-de-france-metropolitaine" target="_blank" rel="noreferrer">fond de carte ouvert</a>
              <span className="mx-2" aria-hidden="true">·</span>
              Limites administratives : <a className="underline underline-offset-2 hover:text-foreground" href="https://www.data.gouv.fr/dataservices/api-decoupage-administratif-api-geo" target="_blank" rel="noreferrer">API Géo</a>{" et "}<a className="underline underline-offset-2 hover:text-foreground" href="https://github.com/gregoiredavid/france-geojson" target="_blank" rel="noreferrer">France GeoJSON</a>
              <span className="mx-2" aria-hidden="true">·</span>
              Pays frontaliers : <a className="underline underline-offset-2 hover:text-foreground" href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
              <span className="mx-2" aria-hidden="true">·</span>
              Fréquentation : données Rennes en Voix
            </p>
          </div>
        </section>
      </div>

      </main>
    <PiedDePage />
    </div>
  );
};

export default Frequentation;

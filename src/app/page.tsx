import { HomeGlass } from "@/components/home/home-glass";
import { getCategoryCounts, searchPublishedEvents } from "@/lib/events/queries";
import { EditorialShell } from "@/components/layout/editorial/editorial-shell";

/** Une reprise pour absorber un incident réseau transitoire au premier rendu. */
async function loadWithRetry<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch {
    try {
      return await load();
    } catch {
      return null;
    }
  }
}

/* Date du jour en français, fuseau d'Abidjan : sert le surtitre du hero.
   Calculée côté serveur pour que le rendu et l'hydratation affichent la même
   valeur. */
const TODAY = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Abidjan",
});

export default async function HomePage() {
  const [upcoming, categoryCounts] = await Promise.all([
    loadWithRetry(() =>
      searchPublishedEvents({ sort: "date_asc", pageSize: 48, includeFirstTicketType: true }),
    ),
    loadWithRetry(() => getCategoryCounts()),
  ]);

  /* Même règle de visibilité que l'ancienne page d'accueil : les sorties de
     Bassam ne sont pas mises en avant sur l'accueil. */
  const visibleEvents = (upcoming?.events ?? []).filter(
    (event) => !event.city.toLocaleLowerCase("fr").includes("bassam"),
  );

  return (
    <EditorialShell>
      <HomeGlass
        events={visibleEvents.slice(0, 12)}
        total={upcoming?.total ?? 0}
        categoryCounts={categoryCounts ?? {}}
        todayLabel={TODAY.format(new Date())}
      />
    </EditorialShell>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, Search } from "lucide-react";

import styles from "./home-glass.module.css";

/* =============================================================================
   Recherche du hero
   --------------------------------------------------------------------------
   Le formulaire traduit une intention (« ce soir », « ce week-end ») en dates
   réelles comprises par /explorer (`du` / `au`). Aucun filtre n'est simulé :
   sans choix, on arrive sur l'agenda complet.
   ========================================================================== */

type When = "all" | "tonight" | "weekend" | "month";

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Abidjan est à UTC+0 : la date UTC est la date locale. */
function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function rangeFor(when: When): { start?: string; end?: string } {
  const today = todayUtc();

  switch (when) {
    case "tonight":
      return { start: isoDate(today), end: isoDate(today) };

    case "weekend": {
      /* Du vendredi au dimanche de la semaine courante, ou du prochain
         vendredi si le week-end est déjà passé. */
      const day = today.getUTCDay();
      const daysToFriday = day === 5 ? 0 : day === 6 ? -1 : day === 0 ? -2 : 5 - day;
      const friday = new Date(today);
      friday.setUTCDate(friday.getUTCDate() + daysToFriday);
      const sunday = new Date(friday);
      sunday.setUTCDate(sunday.getUTCDate() + 2);
      return { start: isoDate(friday), end: isoDate(sunday) };
    }

    case "month": {
      const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
      const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
      return { start: isoDate(first), end: isoDate(last) };
    }

    default:
      return {};
  }
}

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState<When>("all");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams();
    const term = query.trim();
    if (term) params.set("q", term);

    const { start, end } = rangeFor(when);
    if (start) params.set("du", start);
    if (end) params.set("au", end);

    const search = params.toString();
    router.push(search ? `/explorer?${search}` : "/explorer");
  }

  return (
    <form className={styles.search} role="search" onSubmit={onSubmit}>
      <div className={styles.searchField}>
        <Search aria-hidden="true" className={styles.searchIcon} />
        <label className={styles.srOnly} htmlFor="home-search-q">
          Rechercher un événement
        </label>
        <input
          id="home-search-q"
          name="q"
          type="search"
          placeholder="Concert, artiste, lieu…"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className={styles.searchField}>
        <CalendarDays aria-hidden="true" className={styles.searchIcon} />
        <label className={styles.srOnly} htmlFor="home-search-when">
          Quand
        </label>
        <select
          id="home-search-when"
          name="when"
          value={when}
          onChange={(event) => setWhen(event.target.value as When)}
        >
          <option value="all">Toutes les dates</option>
          <option value="tonight">Ce soir</option>
          <option value="weekend">Ce week-end</option>
          <option value="month">Ce mois-ci</option>
        </select>
      </div>

      <button type="submit" className={styles.searchButton}>
        Chercher
        <ArrowRight aria-hidden="true" />
      </button>
    </form>
  );
}

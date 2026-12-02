"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, Check, Mail } from "lucide-react";

import { PublicStorageImage } from "@/components/ui/public-storage-image";
import { HeroSearch } from "@/components/home/hero-search";
import { CATEGORIES, ROUTES, getCategoryLabel } from "@/lib/constants";
import { formatNumber, formatPrice } from "@/lib/utils";
import {
  isStandaloneDisplay,
  serverStandaloneSnapshot,
  subscribeToStandalone,
} from "@/lib/pwa/standalone";
import type { PublishedEventView } from "@/types/database";
import shell from "@/components/layout/editorial/editorial-shell.module.css";

import styles from "./home-glass.module.css";

/* =============================================================================
   Accueil
   ---------------------------------------------------------------------------
   Une page d'acquisition, pas un sommaire : hero de recherche, programme en
   défilé, sorties à la une, familles d'événements, parcours d'achat, preuves,
   espace organisateur, questions fréquentes, clôture.

   Tout ce qui peut être réel l'est : affiches, dates, prix, catégories et
   compteurs viennent de la base. Seuls les textes de présentation sont fixes.
   ========================================================================== */

type HomeGlassProps = {
  events: PublishedEventView[];
  total: number;
  categoryCounts: Record<string, number>;
  todayLabel: string;
};

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", timeZone: "Africa/Abidjan" });
const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "Africa/Abidjan" });
const TIME = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Abidjan",
});
const TICKER_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Africa/Abidjan",
});

function dateParts(value: string) {
  const date = new Date(value);
  return {
    day: DAY.format(date),
    month: MONTH.format(date).replace(/\./g, "").toUpperCase(),
    time: TIME.format(date).replace(":", "H"),
  };
}

function tickerDate(value: string) {
  return TICKER_DATE.format(new Date(value)).replace(/\./g, "").toUpperCase();
}

function priceLabel(event: PublishedEventView) {
  if (event.min_price <= 0 && event.max_price <= 0) return "Gratuit";
  return formatPrice(event.min_price);
}

function priceCaption(event: PublishedEventView) {
  if (event.min_price <= 0 && event.max_price <= 0) return "entrée libre";
  return event.max_price > event.min_price ? "à partir de" : "le billet";
}

function ticketHref(event: PublishedEventView) {
  return event.firstTicketType
    ? `/evenements/${event.slug}/billets?type=${event.firstTicketType.id}`
    : `/evenements/${event.slug}/billets`;
}

/* -------------------------------------------------------------------------- */

function LeadEventCard({ event }: { event: PublishedEventView }) {
  const date = dateParts(event.start_at);
  const image = event.cover_url ?? event.gallery[0] ?? null;
  const href = `/evenements/${event.slug}`;

  return (
    <article className={styles.leadCard}>
      <Link
        href={href}
        className={styles.cardMedia}
        aria-label={`${event.title}, le ${date.day} ${date.month} à ${event.city}`}
      >
        {image ? (
          <PublicStorageImage
            src={image}
            alt=""
            fill
            sizes="(min-width: 1081px) 30vw, (min-width: 621px) 60vw, 100vw"
            quality={85}
            className={styles.cardImage}
          />
        ) : (
          <span className={styles.cardImageFallback} aria-hidden="true" />
        )}
        <span className={styles.cardDate} aria-hidden="true">
          <b>{date.day}</b>
          <span>{date.month}</span>
        </span>
        <span className={styles.cardCat}>{getCategoryLabel(event.category)}</span>
      </Link>

      <div className={styles.leadBody}>
        <p className={styles.leadKicker}>À la une</p>
        <h3>
          <Link href={href}>{event.title}</Link>
        </h3>
        <p className={styles.cardPlace}>
          {event.venue_name ? `${event.venue_name} · ` : ""}
          {event.city}
        </p>
        <p className={styles.leadNote}>
          {event.summary?.trim() || "Billet nominatif · QR code à présenter à l’entrée."}
        </p>
        <div className={styles.leadFoot}>
          <p className={styles.leadPrice}>
            {priceLabel(event)}
            <small>{priceCaption(event)}</small>
          </p>
          <Link href={ticketHref(event)} className={styles.leadCta}>
            Réserver
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function EventCard({ event }: { event: PublishedEventView }) {
  const date = dateParts(event.start_at);
  const image = event.cover_url ?? event.gallery[0] ?? null;
  const href = `/evenements/${event.slug}`;

  return (
    <article className={styles.card}>
      <Link
        href={href}
        className={styles.cardLink}
        aria-label={`${event.title}, le ${date.day} ${date.month} à ${event.city}`}
      >
        <span className={styles.cardMediaSmall}>
          {image ? (
            <PublicStorageImage
              src={image}
              alt=""
              fill
              sizes="(min-width: 1081px) 16vw, (min-width: 621px) 30vw, 44vw"
              quality={85}
              className={styles.cardImage}
            />
          ) : (
            <span className={styles.cardImageFallback} aria-hidden="true" />
          )}
          <span className={styles.cardDate} aria-hidden="true">
            <b>{date.day}</b>
            <span>{date.month}</span>
          </span>
          <span className={styles.cardCat}>{getCategoryLabel(event.category)}</span>
        </span>

        <span className={styles.cardBody}>
          <span className={styles.cardTitle}>{event.title}</span>
          <span className={styles.cardPlace}>{event.venue_name ?? event.city}</span>
        </span>

        <span className={styles.cardFoot}>
          <span className={styles.cardPrice}>
            {priceLabel(event)}
            <small>{priceCaption(event)}</small>
          </span>
          <span className={styles.cardGo} aria-hidden="true">
            <ArrowUpRight />
          </span>
        </span>
      </Link>
    </article>
  );
}

/* -------------------------------------------------------------------------- */

export function HomeGlass({ events, total, categoryCounts, todayLabel }: HomeGlassProps) {
  const [scrolled, setScrolled] = useState(false);
  const isPwa = useSyncExternalStore(
    subscribeToStandalone,
    isStandaloneDisplay,
    serverStandaloneSnapshot,
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const lead = events[0] ?? null;
  const lineup = events.slice(1, 4);
  const posters = events.filter((event) => event.cover_url).slice(0, 3);
  const tickerEvents = events.slice(0, 8);

  const rankedCategories = CATEGORIES.map((category) => ({
    ...category,
    count: categoryCounts[category.slug] ?? 0,
  })).sort((a, b) => b.count - a.count);

  const activeCategories = rankedCategories.filter((category) => category.count > 0);
  /* Les familles qui ont des dates d'abord, puis les autres pour garder six
     entrées stables : une catégorie sans date affiche « — » plutôt que de
     disparaître et de faire sauter la liste d'une visite à l'autre. */
  const moodCategories = [
    ...activeCategories,
    ...rankedCategories.filter((category) => category.count === 0),
  ].slice(0, 6);
  const chartCategories = activeCategories.slice(0, 7);
  const chartMax = Math.max(...chartCategories.map((category) => category.count), 1);
  const topRows = activeCategories.slice(0, 3);
  const nextEvent = lead ? dateParts(lead.start_at) : null;

  return (
    <div className={styles.page}>
      {/* ---------------------------------------------------------------- hero */}
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={`${shell.wrap} ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <p className={styles.heroMeta}>
              <span className={styles.heroDot} aria-hidden="true" />
              Abidjan · {todayLabel}
            </p>
            <h1 id="hero-title" className={styles.heroTitle}>
              La ville a un programme.
              <em>Trouvez votre place.</em>
            </h1>
            <p className={styles.heroLead}>
              Concerts, festivals, spectacles et grands matchs. Réservez en trente secondes, entrez
              avec votre téléphone.
            </p>

            <HeroSearch />

            <ul className={styles.heroProof}>
              <li>
                <strong>{formatNumber(total)}</strong> événements en ligne
              </li>
              <li>
                <strong>30 s</strong> pour réserver
              </li>
              <li>
                <strong>5</strong> moyens de paiement
              </li>
            </ul>
          </div>

          {posters.length ? (
            <div className={styles.heroArt}>
              {posters.map((event, index) => (
                <Link
                  key={event.id}
                  href={`/evenements/${event.slug}`}
                  className={`${styles.poster} ${styles[`p${index + 1}`]}`}
                  aria-label={event.title}
                >
                  <PublicStorageImage
                    src={event.cover_url!}
                    alt=""
                    fill
                    sizes="(min-width: 1081px) 17vw, (min-width: 861px) 30vw, 40vw"
                    quality={85}
                    preload={index === 1}
                    className={styles.posterImage}
                  />
                </Link>
              ))}

              {lead ? (
                <Link
                  href={`/evenements/${lead.slug}`}
                  className={styles.ticket}
                  aria-label={`Billet en vente — ${lead.title}`}
                >
                  <span className={styles.ticketTop}>
                    <span className={styles.ticketBrand}>event.</span>
                    <span className={styles.ticketAdmit}>Admission</span>
                  </span>
                  <span className={styles.ticketTitle}>
                    {lead.title}
                    <span>
                      {lead.venue_name ? `${lead.venue_name} · ` : ""}
                      {lead.city}
                    </span>
                  </span>
                  <span className={styles.ticketRow}>
                    <span>{nextEvent ? `${nextEvent.day} ${nextEvent.month}` : "Bientôt"}</span>
                    <span>{nextEvent?.time ?? ""}</span>
                    <span>{getCategoryLabel(lead.category)}</span>
                  </span>
                  <span className={styles.ticketBottom}>
                    <span className={styles.barcode} aria-hidden="true" />
                    <span className={styles.ticketNo}>Scan à l’entrée</span>
                  </span>
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* ------------------------------------------------------------ programme */}
      {tickerEvents.length ? (
        <section className={styles.board} aria-label="Les prochaines dates">
          <div className={`${shell.wrap} ${styles.boardInner}`}>
            <span className={styles.boardLabel}>Au programme</span>
            <div className={styles.boardMask}>
              <div className={styles.boardTrack}>
                {[0, 1].map((copy) =>
                  tickerEvents.map((event) => (
                    <Link
                      key={`${copy}-${event.id}`}
                      href={`/evenements/${event.slug}`}
                      className={styles.boardItem}
                      aria-hidden={copy === 1 ? "true" : undefined}
                      tabIndex={copy === 1 ? -1 : undefined}
                    >
                      <time dateTime={event.start_at.slice(0, 10)}>
                        {tickerDate(event.start_at)}
                      </time>
                      <b>{event.title}</b>
                      <span>· {event.venue_name ?? event.city}</span>
                    </Link>
                  )),
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------- à l'affiche */}
      <section className={styles.section} id="affiche" aria-labelledby="lineup-title">
        <div className={shell.wrap}>
          <div className={styles.sectionHead}>
            <h2 id="lineup-title">
              Les prochaines <em>sorties.</em>
            </h2>
            <Link href={ROUTES.explore} className={styles.linkArrow}>
              Tout l&apos;agenda
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          {lead ? (
            <div className={styles.cards}>
              <LeadEventCard event={lead} />
              {lineup.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <h3>Le programme se prépare</h3>
              <p>Les événements publiés apparaîtront ici dès leur mise en ligne.</p>
              <Link href={ROUTES.explore} className={styles.linkArrow}>
                Explorer l&apos;agenda
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------- catégories */}
      <section
        className={`${styles.section} ${styles.moods}`}
        id="envies"
        aria-labelledby="moods-title"
      >
        <div className={`${shell.wrap} ${styles.moodsGrid}`}>
          <div className={styles.moodsCopy}>
            <h2 id="moods-title">
              Vous cherchez <em>quoi ?</em>
            </h2>
            <p>
              Les familles qui font la ville, réunies dans un seul agenda. Choisissez
              l&apos;ambiance, on s&apos;occupe des dates.
            </p>
          </div>

          <ul className={styles.moodList}>
            {moodCategories.map((category) => (
              <li key={category.slug}>
                <Link href={`/explorer?categorie=${category.slug}`}>
                  <span className={styles.moodName}>{category.label}</span>
                  <span className={styles.moodDots} aria-hidden="true" />
                  <span className={styles.moodCount}>
                    {category.count > 0 ? formatNumber(category.count) : "—"}
                  </span>
                  <span className={styles.moodArrow} aria-hidden="true">
                    <ArrowRight />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------------- parcours */}
      <section className={styles.section} aria-labelledby="how-title">
        <div className={shell.wrap}>
          <h2 id="how-title">
            Trois gestes, <em>et vous y êtes.</em>
          </h2>
          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.stepNum}>01</span>
              <h3>Choisissez</h3>
              <p>
                Filtrez par date, par ville ou par envie. Les événements à venir s&apos;affichent en
                direct.
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNum}>02</span>
              <h3>Payez</h3>
              <p>
                Wave, Orange Money, MTN MoMo, Moov Money ou carte bancaire. Le billet arrive dans
                votre compte, sans impression.
              </p>
            </li>
            <li className={styles.step}>
              <span className={styles.stepNum}>03</span>
              <h3>Entrez</h3>
              <p>Présentez le QR code à la porte. Un scan, et la soirée commence.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* ----------------------------------------------------------------- preuves */}
      <section className={`${styles.section} ${styles.trust}`} aria-labelledby="trust-title">
        <div className={`${shell.wrap} ${styles.trustGrid}`}>
          <div className={styles.trustCopy}>
            <h2 id="trust-title">
              Un billet. <em>Zéro paperasse.</em>
            </h2>
            <p>
              Tout se règle depuis votre téléphone, du paiement à l&apos;entrée. Les conditions
              d&apos;annulation de chaque organisateur sont affichées avant l&apos;achat.
            </p>
            <div className={styles.payRow}>
              <span className={styles.pay}>
                <i className={styles.payOrange} aria-hidden="true" />
                Orange Money
              </span>
              <span className={styles.pay}>
                <i className={styles.payMtn} aria-hidden="true" />
                MTN MoMo
              </span>
              <span className={styles.pay}>
                <i className={styles.payWave} aria-hidden="true" />
                Wave
              </span>
              <span className={styles.pay}>
                <i className={styles.payMoov} aria-hidden="true" />
                Moov Money
              </span>
              <span className={styles.pay}>
                <i className={styles.payCard} aria-hidden="true" />
                Carte bancaire
              </span>
            </div>
          </div>

          <ul className={styles.trustList}>
            <li>
              <Check aria-hidden="true" />
              <div>
                <b>Billet instantané</b>
                <span>
                  Disponible dans « Mes billets » dès le paiement confirmé, avec son QR code.
                </span>
              </div>
            </li>
            <li>
              <Check aria-hidden="true" />
              <div>
                <b>Scan à l&apos;entrée</b>
                <span>Un QR code unique, contrôlé en une seconde à la porte.</span>
              </div>
            </li>
            <li>
              <Check aria-hidden="true" />
              <div>
                <b>Paiement sécurisé</b>
                <span>Mobile money et carte bancaire, encaissés en FCFA sans frais cachés.</span>
              </div>
            </li>
            <li>
              <Check aria-hidden="true" />
              <div>
                <b>Support sous 24 h</b>
                <span>Une équipe à Abidjan, du lundi au vendredi.</span>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ organisateurs */}
      <section className={styles.organizers} id="organisateurs" aria-labelledby="org-title">
        <div className={`${shell.wrap} ${styles.orgGrid}`}>
          <div className={styles.orgCopy}>
            <p className={styles.orgKicker}>Vous organisez</p>
            <h2 id="org-title">
              Remplissez la salle. <em>On gère le reste.</em>
            </h2>
            <p>
              Votre page événement en quelques minutes, les ventes en direct et les versements
              suivis depuis l&apos;espace organisateur. Sans matériel, sans intermédiaire.
            </p>
            <ul className={styles.orgList}>
              <li>
                <Check aria-hidden="true" />
                Page de vente, affiche et description au même endroit
              </li>
              <li>
                <Check aria-hidden="true" />
                Paiements mobile money et carte, reversés automatiquement
              </li>
              <li>
                <Check aria-hidden="true" />
                Scan à l&apos;entrée et statistiques de remplissage en direct
              </li>
            </ul>
            <div className={styles.orgActions}>
              <Link href="/devenir-organisateur" className={`${styles.btn} ${styles.btnAmber}`}>
                Créer un événement
              </Link>
              <Link href="/organisateurs" className={`${styles.btn} ${styles.btnGhostLight}`}>
                Voir les organisateurs
              </Link>
            </div>
          </div>

          <div className={styles.panel} aria-label="L’agenda en chiffres">
            <div className={styles.panelTop}>
              <span>L&apos;agenda en chiffres</span>
              <span className={styles.panelLive}>En ligne</span>
            </div>
            <div className={styles.panelBody}>
              <div className={styles.panelValue}>
                <b>{formatNumber(total)}</b>
                <span>événement{total > 1 ? "s" : ""} à venir</span>
              </div>

              {chartCategories.length ? (
                <div className={styles.bars} aria-hidden="true">
                  {chartCategories.map((category) => (
                    <i
                      key={category.slug}
                      style={
                        {
                          "--bar": `${Math.max(Math.round((category.count / chartMax) * 100), 10)}%`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              ) : null}

              <div className={styles.panelRows}>
                {topRows.length ? (
                  topRows.map((category) => (
                    <div key={category.slug}>
                      <span>{category.label}</span>
                      <b>{formatNumber(category.count)}</b>
                    </div>
                  ))
                ) : (
                  <>
                    <div>
                      <span>Page de vente</span>
                      <b>Incluse</b>
                    </div>
                    <div>
                      <span>Scan à l&apos;entrée</span>
                      <b>Inclus</b>
                    </div>
                    <div>
                      <span>Paiements</span>
                      <b>5 moyens</b>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- faq */}
      <section className={styles.section} id="aide" aria-labelledby="faq-title">
        <div className={`${shell.wrap} ${styles.faqGrid}`}>
          <div className={styles.faqCopy}>
            <h2 id="faq-title">
              Questions <em>fréquentes.</em>
            </h2>
            <p>Une réponse manque ? Écrivez-nous, on répond sous 24 h.</p>
            <Link href="/contact" className={styles.faqLink}>
              Écrire au support
              <ArrowRight aria-hidden="true" />
            </Link>

            <Link href="/contact" className={styles.support}>
              <span className={styles.supportIcon} aria-hidden="true">
                <Mail />
              </span>
              <span>
                <b>Support par e-mail</b>
                <span>Du lundi au vendredi · réponse sous 24 h</span>
              </span>
            </Link>
          </div>

          <div className={styles.faqList}>
            <details open>
              <summary>
                Comment je reçois mon billet ?
                <span className={styles.faqPlus} aria-hidden="true">
                  +
                </span>
              </summary>
              <p>
                Dès le paiement confirmé, le billet apparaît dans « Mes billets » et dans
                l&apos;application. Il contient un QR code unique, à présenter à l&apos;entrée.
              </p>
            </details>
            <details>
              <summary>
                Quels moyens de paiement acceptez-vous ?
                <span className={styles.faqPlus} aria-hidden="true">
                  +
                </span>
              </summary>
              <p>
                Wave, Orange Money, MTN MoMo, Moov Money et carte bancaire Visa ou Mastercard. Le
                paiement se fait en quelques secondes, en FCFA.
              </p>
            </details>
            <details>
              <summary>
                Puis-je acheter plusieurs billets ?
                <span className={styles.faqPlus} aria-hidden="true">
                  +
                </span>
              </summary>
              <p>
                Oui, jusqu&apos;à 10 billets par commande. Chaque billet possède son propre QR code,
                scanné individuellement à l&apos;entrée.
              </p>
            </details>
            <details>
              <summary>
                Et si l&apos;événement est annulé ?
                <span className={styles.faqPlus} aria-hidden="true">
                  +
                </span>
              </summary>
              <p>
                Les conditions d&apos;annulation et de remboursement sont fixées par
                l&apos;organisateur et affichées sur la fiche de l&apos;événement. En cas de souci,
                écrivez-nous : nous vous accompagnons dans la démarche.
              </p>
            </details>
            <details>
              <summary>
                Comment devenir organisateur ?
                <span className={styles.faqPlus} aria-hidden="true">
                  +
                </span>
              </summary>
              <p>
                Créez votre compte, présentez votre structure et publiez votre premier événement
                depuis l&apos;espace organisateur.
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ clôture */}
      <section className={styles.final} aria-labelledby="final-title">
        <div className={`${shell.wrap} ${styles.finalInner}`}>
          <h2 id="final-title">
            On garde <em>votre place ?</em>
          </h2>
          <div className={styles.finalSide}>
            <p>
              Les prochaines dates partent vite. Parcourez l&apos;agenda et gardez votre billet dans
              votre poche.
            </p>
            <div className={styles.finalActions}>
              <Link href={ROUTES.explore} className={`${styles.btn} ${styles.btnInk}`}>
                Voir l&apos;agenda
              </Link>
              <Link href={ROUTES.register} className={`${styles.btn} ${styles.btnGhostDark}`}>
                Créer un compte
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Barre mobile : jamais dans la PWA installée (la barre d'onglets suffit). */}
      {!isPwa ? (
        <div
          className={`${styles.mobileCta} ${scrolled ? styles.mobileCtaVisible : ""}`}
          inert={!scrolled}
        >
          <Link href={ROUTES.explore} className={`${styles.btn} ${styles.btnAmber}`}>
            Trouver un billet
          </Link>
          <Link href="/devenir-organisateur" className={`${styles.btn} ${styles.btnGhost}`}>
            Organiser
          </Link>
        </div>
      ) : null}
    </div>
  );
}

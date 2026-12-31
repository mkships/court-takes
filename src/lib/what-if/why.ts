/**
 * Why one player is the favourite: what the two versions really did, counted from past results. The chance itself comes
 * from the ratings, which are built from the same results, so these are the reasons behind it and not a second model.
 */
import { againstTop, inDeciders, matchesIn, played, rates, setsOf, tally, titles, type Result, type Tally } from "../players/results.ts";
import type { Side, Surface } from "../types.ts";
import { percentFor, sideName, SURFACES, type Era, type Matchup } from "./matchup.ts";

/** A share of points, and what the whole tour won at the time. Whole per cents, as the page shows them. */
export interface Share {
  won: number;
  tour: number;
}

export interface CourtFacts extends Tally {
  /** Missing before the tours recorded it, and after too few matches. */
  serve?: Share;
  back?: Share;
}

/** The four slams in the order of the year. */
export const SLAMS = ["Australian Open", "Roland Garros", "Wimbledon", "US Open"] as const;
export type Slam = (typeof SLAMS)[number];

/** Past results spell them in several ways, such as "Us Open" and "Australian Chps.". */
const slamOf = (event: string): Slam => (/^austral/i.test(event) ? "Australian Open" : /^wimbledon/i.test(event) ? "Wimbledon" : /^us /i.test(event) ? "US Open" : "Roland Garros");

/** One version of a player: a peak, a season or the last 52 weeks. */
export interface VersionFacts {
  courts: Record<"all" | Surface, CourtFacts>;
  topTen: Tally;
  deciders: Tally;
  tiebreaks: Tally;
  /** The slams won, in order. */
  slams: Slam[];
  /** The whole career up to the end of this version, for a court that hardly fits into one year. */
  soFar: Record<Surface, Tally & { slams: Slam[] }>;
}

/** Matches the two really played, over their whole careers. `won` is player a's. */
export type Meetings = Record<"all" | Surface, Tally>;

export interface Facts {
  /** By era id. */
  versions: Record<string, VersionFacts>;
  /** Missing when they never met, and for a player against himself or herself. */
  meetings?: Meetings;
}

/** The share of serve points won on a tour, by season and then court. */
export type TourServe = Record<number, Partial<Record<"all" | Surface, { points: number; won: number }>>>;

const COURT_KEYS = ["all", ...SURFACES] as const;
/** Fewer matches with serve numbers than this say too little. */
const SERVED = 5;

const byCourt = (results: Result[], court: "all" | Surface) => (court === "all" ? results : results.filter((r) => r.surface === court));

/** `results` are the matches of that version, and `career` is every match up to its end. */
export function versionFacts(results: Result[], career: Result[], id: string, serve: TourServe): VersionFacts {
  const own = [...results].sort((x, y) => x.date.localeCompare(y.date));
  const seasons = [...new Set(own.map((r) => r.season))];
  const courts = Object.fromEntries(
    COURT_KEYS.map((court) => {
      const here = byCourt(own, court);
      const r = rates(here, id);
      const usual = seasons.reduce((sum, s) => ({ points: sum.points + (serve[s]?.[court]?.points ?? 0), won: sum.won + (serve[s]?.[court]?.won ?? 0) }), { points: 0, won: 0 });
      const tour = usual.points ? Math.round((100 * usual.won) / usual.points) : null;
      const known = r.matches >= SERVED && tour !== null && r.serveWon !== null && r.returnWon !== null;
      return [court, { ...tally(here, id), ...(known && { serve: { won: Math.round(r.serveWon!), tour }, back: { won: Math.round(r.returnWon!), tour: 100 - tour } }) }];
    }),
  ) as VersionFacts["courts"];
  const breaks = played(own).flatMap((r) => setsOf(r.score).filter((s) => s.tiebreak).map((s) => s.won === (r.winner === id)));
  const slams = (of: Result[]) => titles(of, id).filter((r) => r.level === "slam").map((r) => slamOf(r.event));
  return {
    courts,
    topTen: againstTop(own, id, 10),
    deciders: inDeciders(own, id),
    tiebreaks: { won: breaks.filter(Boolean).length, lost: breaks.filter((won) => !won).length },
    slams: slams(own),
    soFar: Object.fromEntries(SURFACES.map((court) => [court, { ...tally(byCourt(career, court), id), slams: slams(byCourt(career, court)) }])) as VersionFacts["soFar"],
  };
}

export function meetingsFrom(results: Result[], a: string, b: string): Meetings | undefined {
  const met = played(results).filter((r) => [r.winner, r.loser].includes(a) && [r.winner, r.loser].includes(b));
  if (a === b || !met.length) return undefined;
  return Object.fromEntries(COURT_KEYS.map((court) => [court, tally(byCourt(met, court), a)])) as Meetings;
}

/** The numbers behind a reason, for the picture beside it: a share in per cent, points above or below the tour, a plain count, or every slam won. */
export type Figure = { unit: "share" | "tour" | "count"; mine: number; theirs: number } | { unit: "slams"; mine: Slam[]; theirs: Slam[] };

export interface Point {
  claim: string;
  proof: string;
  figure?: Figure;
}

export interface Case {
  title: string;
  lead: string;
  /** What speaks for each player, the strongest first. Never empty. */
  points: Record<Side, Point[]>;
  /** The two versions in numbers. */
  rows: { label: string; a: string; b: string; better: Side | null; bars?: Record<Side, number>; slams?: Record<Side, Slam[]> }[];
}

type Kind = "record" | "court" | "soFar" | "courtSlams" | "topTen" | "serve" | "return" | "slams" | "tiebreaks" | "deciders" | "meetings";

const COURTS: Record<Surface, string> = { hard: "hard courts", clay: "clay", grass: "grass" };
const flip = (side: Side): Side => (side === "a" ? "b" : "a");
const whole = (t: Tally) => Math.round((100 * t.won) / matchesIn(t));
const owned = (name: string) => (name.endsWith("s") ? `${name}’` : `${name}’s`);
const list = (words: string[]) => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
const matches = (n: number) => `${n} match${n === 1 ? "" : "es"}`;
const share = (t: Tally) => (t.lost === 0 ? `all ${matchesIn(t)}` : `${t.won} of ${matchesIn(t)}`);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** "the US Open", but "Wimbledon". */
const cup = (event: string) => (/open$/i.test(event) ? `the ${event}` : event);

/** "in 2017", "in 2006–07" or "in the last 52 weeks". */
const during = (era: Era) => (era.label === "Now" ? "in the last 52 weeks" : `in ${era.label.replace("Peak, ", "")}`);

/** How much each kind says about who wins. A few tiebreaks or deciding sets are mostly luck. */
const VALUE: Record<Kind, number> = { record: 1.2, court: 1.3, soFar: 1.2, courtSlams: 1.2, meetings: 1.2, serve: 1.1, return: 1.1, topTen: 1, slams: 0.9, tiebreaks: 0.5, deciders: 0.5 };

interface Edge extends Point {
  kind: Kind;
  side: Side;
  /** Puts different kinds in one order. */
  weight: number;
}

/** What separates the two, with who it speaks for, and the things where neither is clearly ahead. */
function edges(matchup: Matchup, facts: Facts): { clear: Edge[]; even: Record<Side, Edge[]> } {
  const { surface } = matchup;
  const name = (s: Side) => sideName(matchup, s);
  const of = { a: facts.versions[matchup.a.era.id], b: facts.versions[matchup.b.era.id] };
  const clear: Edge[] = [];
  const even: Record<Side, Edge[]> = { a: [], b: [] };
  if (!of.a || !of.b) return { clear, even };
  // Two versions of one player already have their years in the name.
  const same = matchup.a.player.id === matchup.b.player.id;
  const span = { a: same ? "" : during(matchup.a.era), b: same ? "" : during(matchup.b.era) };
  const tidy = (text: string) => text.replace(/ +([.,])/g, "$1").replace(/ {2,}/g, " ");
  /** The years for the second player in a sentence, left out when they are the same. */
  const then = (s: Side) => (span.a === span.b ? "" : ` ${span[s]}`);
  const court = COURTS[surface];
  /** Both numbers of a figure, player a's first. */
  type Pair = ["share" | "tour" | "count", number, number] | ["slams", Slam[], Slam[]];
  const seenBy = (side: Side, [unit, x, y]: Pair): Figure => ({ unit, mine: side === "a" ? x : y, theirs: side === "a" ? y : x }) as Figure;
  const add = (kind: Kind, side: Side, weight: number, claim: string, proof: string, figure: Pair) => clear.push({ kind, side, weight: Math.min(3, weight) * VALUE[kind], claim, proof: tidy(proof), figure: seenBy(side, figure) });
  /** Nobody is ahead, which speaks for whoever is behind everywhere else. */
  const level = (kind: Kind, claim: (side: Side) => string, proof: (side: Side) => string, figure: Pair) => {
    for (const side of ["a", "b"] as const) even[side].push({ kind, side, weight: VALUE[kind], claim: claim(side), proof: tidy(proof(side)), figure: seenBy(side, figure) });
  };

  /** Compares two shares of matches. Both need `enough` matches, and the gap has to be `gap` per cent. */
  const compare = (kind: Kind, [x, y]: [Tally, Tally], enough: number, gap: number, claim: (side: Side, mine: Tally) => string, proof: (side: Side, mine: Tally, theirs: Tally) => string, same?: (side: Side) => string) => {
    if (matchesIn(x) < enough || matchesIn(y) < enough) return;
    const lead = whole(x) - whole(y);
    const shares: Pair = ["share", whole(x), whole(y)];
    const tell = (side: Side) => (side === "a" ? proof(side, x, y) : proof(side, y, x));
    if (Math.abs(lead) < gap) {
      if (same) level(kind, same, tell, shares);
      return;
    }
    const side: Side = lead > 0 ? "a" : "b";
    add(kind, side, Math.abs(lead) / gap, claim(side, lead > 0 ? x : y), tell(side), shares);
  };

  compare(
    "record", [of.a.courts.all, of.b.courts.all], 10, 4,
    (s) => `${name(s)} lost less often.`,
    (s, mine, theirs) => `Won ${mine.won} of ${matches(matchesIn(mine))} ${span[s]}, or ${whole(mine)}%. ${name(flip(s))} won ${theirs.won} of ${matchesIn(theirs)}${then(flip(s))}, or ${whole(theirs)}%.`,
    (s) => `${name(s)} won just as often.`,
  );

  const here = { a: of.a.courts[surface], b: of.b.courts[surface] };
  compare(
    "court", [here.a, here.b], 3, 7,
    (s, mine) => (mine.lost === 0 ? `Nobody beat ${name(s)} on ${court}.` : `${name(s)} was stronger on ${court}.`),
    (s, mine, theirs) => `Won ${share(mine)} matches there ${span[s]}. ${name(flip(s))} won ${share(theirs)}${then(flip(s))}.`,
    (s) => `${name(s)} was just as good on ${court}.`,
  );

  // A year holds only a few weeks of grass, so the career up to then counts as well.
  const career = { a: of.a.soFar[surface], b: of.b.soFar[surface] };
  // A peak ends in the middle of a year, so it can't say "by the end of 1981".
  const until = (s: Side) => (matchup[s].era.label.startsWith("Peak") ? "by the end of that peak" : matchup[s].era.years ? `by the end of ${matchup[s].era.label}` : "so far");
  compare(
    "soFar", [career.a, career.b], 8, 5,
    (s) => `${name(s)} had the better career on ${court}.`,
    (s, mine, theirs) => `Won ${mine.won} of ${matches(matchesIn(mine))} there ${until(s)}, or ${whole(mine)}%. ${name(flip(s))} had won ${theirs.won} of ${matchesIn(theirs)}, or ${whole(theirs)}%.`,
    (s) => `${name(s)} had as good a career on ${court}.`,
  );
  const [few, many]: Side[] = matchesIn(career.a) < matchesIn(career.b) ? ["a", "b"] : ["b", "a"];
  if (matchesIn(career[few]) < 8 && matchesIn(career[many]) >= 15 && whole(career[many]) >= 55)
    add("soFar", many, 2, `${name(many)} knew ${court} far better.`, `Had played ${matches(matchesIn(career[many]))} there ${until(many)} and won ${career[many].won}. ${name(few)} had played ${matchesIn(career[few]) || "none"}.`, ["count", matchesIn(career.a), matchesIn(career.b)]);
  const majors = career.a.slams.length - career.b.slams.length;
  if (majors) {
    const side: Side = majors > 0 ? "a" : "b";
    const theirs = career[flip(side)].slams.length;
    add("courtSlams", side, Math.abs(majors) * 0.8, `${name(side)} had won more slams on ${court}.`, `Had won a slam there ${times(career[side].slams.length)} ${until(side)}. ${name(flip(side))} had ${theirs ? `done it ${times(theirs)}` : "not won one there"}.`, ["slams", career.a.slams, career.b.slams]);
  }

  compare(
    "topTen", [of.a.topTen, of.b.topTen], 4, 10,
    (s) => `${name(s)} did better against the best.`,
    (s, mine, theirs) => `Won ${mine.won} of ${matches(matchesIn(mine))} against the top ten ${span[s]}. ${name(flip(s))} won ${theirs.won} of ${matchesIn(theirs)}${then(flip(s))}.`,
    (s) => `${name(s)} held up as well against the best.`,
  );

  // Serve and return are measured against the tour of the time, because rackets, balls and courts have changed.
  for (const [kind, key] of [["serve", "serve"], ["return", "back"]] as const) {
    const onCourt = here.a[key] && here.b[key];
    const [x, y] = onCourt ? [here.a[key]!, here.b[key]!] : [of.a.courts.all[key], of.b.courts.all[key]];
    if (!x || !y) continue;
    const than = (s: Share) => (s.won === s.tour ? "the same as the tour" : `${Math.abs(s.won - s.tour)} ${s.won > s.tour ? "more" : "fewer"} than the tour`);
    const tell = (side: Side) => {
      const [mine, theirs] = side === "a" ? [x, y] : [y, x];
      return `Won ${mine.won}% of ${kind} points${onCourt ? ` on ${court}` : ""} ${span[side]}, ${than(mine)}${matchup[side].era.years ? " at the time" : ""}. ${name(flip(side))} won ${theirs.won}%, ${than(theirs)}.`;
    };
    const [overA, overB] = [x.won - x.tour, y.won - y.tour];
    const above: Pair = ["tour", overA, overB];
    const gap = overA - overB;
    const side: Side = gap > 0 ? "a" : "b";
    if (Math.abs(gap) >= 2) add(kind, side, Math.abs(gap) / 2, `${owned(name(side))} ${kind} was the bigger weapon.`, tell(side), above);
    else level(kind, (s) => `${owned(name(s))} ${kind} was just as good.`, tell, above);
  }

  const slams = of.a.slams.length - of.b.slams.length;
  if (slams) {
    const side: Side = slams > 0 ? "a" : "b";
    const theirs = of[flip(side)].slams;
    add("slams", side, Math.abs(slams), `${name(side)} was winning the biggest titles.`, `Won ${list(of[side].slams.map(cup))} ${span[side]}. ${name(flip(side))} won ${theirs.length ? list(theirs.map(cup)) : "no slam"}${then(flip(side))}.`, ["slams", of.a.slams, of.b.slams]);
  }

  const small = (s: Side, mine: Tally, theirs: Tally) => `Won ${mine.won} of ${matchesIn(mine)} ${span[s]}. ${name(flip(s))} won ${theirs.won} of ${matchesIn(theirs)}${then(flip(s))}.`;
  compare("tiebreaks", [of.a.tiebreaks, of.b.tiebreaks], 8, 14, (s) => `${name(s)} was better in tiebreaks.`, small);
  compare("deciders", [of.a.deciders, of.b.deciders], 6, 16, (s) => `${name(s)} was harder to beat in a deciding set.`, small);

  const met = facts.meetings;
  if (met) {
    const onCourt = matchesIn(met[surface]) >= 2;
    const t = onCourt ? met[surface] : met.all;
    const side: Side = t.won > t.lost ? "a" : "b";
    const [won, total] = [Math.max(t.won, t.lost), matchesIn(t)];
    const where = onCourt ? ` on ${court}` : "";
    const score = (s: Side, m: Tally) => (s === "a" ? `${m.won}–${m.lost}` : `${m.lost}–${m.won}`);
    const tell = (s: Side) => `They really met ${times(total)}${where}, and it ended ${score(s, t)} for ${name(s)}.${onCourt && matchesIn(met.all) > total ? ` On all courts it was ${score(s, met.all)}.` : ""} That covers both whole careers, not only these years.`;
    if (total >= 2 && won / total >= 0.58) add("meetings", side, (won / total - 0.5) * 4 + total / 12, `${name(side)} won the real rivalry${where}.`, tell(side), ["count", t.won, t.lost]);
    else if (total >= 4) level("meetings", (s) => `${name(s)} kept the real rivalry${where} close.`, (s) => tell(s).replace(/ended (\S+) for .+?\./, "ended $1."), ["count", t.won, t.lost]);
  }
  return { clear: clear.sort((x, y) => y.weight - x.weight), even };
}

const THINGS: Record<Kind, (surface: Surface) => string> = {
  record: () => "how rarely a match was lost",
  court: (s) => `the form on ${COURTS[s]}`,
  soFar: (s) => `the career record on ${COURTS[s]}`,
  courtSlams: (s) => `the slams won on ${COURTS[s]}`,
  topTen: () => "the record against the top ten",
  serve: () => "the serve",
  return: () => "the return",
  slams: () => "the big titles won",
  tiebreaks: () => "the tiebreaks",
  deciders: () => "the deciding sets",
  meetings: () => "the real head-to-head",
};

const SHOWN = 4;

/** The labels of the table, for the page before a pick. */
export const caseRows = (surface: Surface) => ["All matches", `On ${COURTS[surface]}`, `Career on ${COURTS[surface]}`, "Against the top ten", "Serve points won", "Return points won", "Slams won"];

function rowsFor(matchup: Matchup, facts: Facts): Case["rows"] {
  const { surface } = matchup;
  const of = { a: facts.versions[matchup.a.era.id], b: facts.versions[matchup.b.era.id] };
  if (!of.a || !of.b) return [];
  const [all, court, soFar, top, serve, back, slams] = caseRows(surface);
  const row = (label: string, a: string, b: string, gap: number | null, bars: [number, number]) => ({ label, a, b, better: !gap ? null : gap > 0 ? ("a" as const) : ("b" as const), bars: { a: bars[0], b: bars[1] } });
  const record = (label: string, x: Tally, y: Tally) => {
    const show = (t: Tally) => (matchesIn(t) ? `${t.won}–${t.lost}` : "None");
    return row(label, show(x), show(y), matchesIn(x) && matchesIn(y) ? whole(x) - whole(y) : matchesIn(x) - matchesIn(y), [x, y].map((t) => (matchesIn(t) ? whole(t) / 100 : 0)) as [number, number]);
  };
  const points = (label: string, key: "serve" | "back"): Case["rows"] => {
    const onCourt = of.a.courts[surface][key] && of.b.courts[surface][key];
    const pick = (f: VersionFacts) => (onCourt ? f.courts[surface][key] : f.courts.all[key]);
    const [x, y] = [pick(of.a), pick(of.b)];
    if (!x && !y) return [];
    const show = (s?: Share) => (s ? `${s.won}% (${signed(s.won - s.tour)})` : "No data");
    return [row(label, show(x), show(y), x && y ? x.won - x.tour - (y.won - y.tour) : x ? 1 : -1, [(x?.won ?? 0) / 100, (y?.won ?? 0) / 100])];
  };
  return [
    record(all, of.a.courts.all, of.b.courts.all),
    record(court, of.a.courts[surface], of.b.courts[surface]),
    record(soFar, of.a.soFar[surface], of.b.soFar[surface]),
    record(top, of.a.topTen, of.b.topTen),
    ...points(serve, "serve"),
    ...points(back, "back"),
    { ...row(slams, String(of.a.slams.length), String(of.b.slams.length), of.a.slams.length - of.b.slams.length, [0, 0]), slams: { a: of.a.slams, b: of.b.slams } },
  ];
}

export function caseFor(matchup: Matchup, facts: Facts | undefined): Case {
  const name = (s: Side) => sideName(matchup, s);
  const chance = percentFor(matchup);
  const lead: Side = chance >= 50 ? "a" : "b";
  const behind = flip(lead);
  const top = Math.max(chance, 100 - chance);
  const { clear, even } = facts ? edges(matchup, facts) : { clear: [], even: { a: [], b: [] } };
  const own = (s: Side) => {
    const mine = clear.filter((e) => e.side === s);
    // The slams on this court say it better than the year's.
    return mine.filter((e) => e.kind !== "slams" || !mine.some((x) => x.kind === "courtSlams")).slice(0, SHOWN);
  };
  /** Someone with hardly an edge still gets what is level, and nothing is level twice. */
  const taken = new Set<Kind>();
  const shown = (s: Side) => {
    const level = even[s].filter((e) => !taken.has(e.kind)).sort((x, y) => y.weight - x.weight).slice(0, Math.max(0, 2 - own(s).length));
    level.forEach((e) => taken.add(e.kind));
    const points = [...own(s), ...level];
    return points.length ? points : [fallback(s)];
  };
  const things = (s: Side, n: number) => list(own(s).slice(0, n).map((e) => THINGS[e.kind](matchup.surface)));

  const where = `on ${COURTS[matchup.surface]} over best of ${matchup.bestOf}`;
  const word = top >= 80 ? "a heavy favourite" : top >= 60 ? "a clear favourite" : top >= 53 ? "a slight favourite" : "only just ahead";
  const first =
    top === 50
      ? `Nothing separates them ${where}: play it 100 times and each wins about 50.`
      : `${name(lead)} is ${word} ${where}: play it 100 times and ${name(lead)} wins about ${top}.`;
  const why = things(lead, 2) && (top === 50 ? ` ${name(lead)} has ${things(lead, 2)}.` : ` The biggest reason${own(lead).length > 1 ? "s are" : " is"} ${things(lead, 2)}.`);
  const hope = own(behind).length > 0 && (top === 50 ? ` ${name(behind)} has ${things(behind, 1)}.` : ` ${owned(name(behind))} best hope is ${things(behind, 1)}.`);

  // The rivalry always gets a word, also when it says little.
  const met = facts?.meetings;
  const rivalry =
    !facts || matchup.a.player.id === matchup.b.player.id || own("a").concat(own("b")).some((e) => e.kind === "meetings")
      ? ""
      : !met
        ? " They never met for real."
        : ` For real they met ${times(matchesIn(met.all))}, and it ended ${Math.max(met.all.won, met.all.lost)}–${Math.min(met.all.won, met.all.lost)}${met.all.won === met.all.lost ? "" : ` for ${name(met.all.won > met.all.lost ? "a" : "b")}`}.`;

  const gap = Math.round(matchup[lead].era.ratings.overall) - Math.round(matchup[behind].era.ratings.overall);
  const fallback = (s: Side): Point =>
    s === lead && gap > 0
      ? { claim: `${name(s)} had built up more.`, proof: `Our Elo also counts the years before and how good the beaten opponents were. It has ${name(s)} ${gap} ahead across all courts.` }
      : { claim: `Not much speaks for ${name(s)} here.`, proof: `That still leaves about ${100 - top} wins in 100, because a few points can decide a set.` };

  // Whoever is behind chooses first from what is level.
  const [behindHas, leadHas] = [shown(behind), shown(lead)];
  return {
    title: top === 50 ? `Why ${name("a")} and ${name("b")} are level` : `Why ${name(lead)} wins this ${top}% of the time`,
    lead: `${first}${why || ""}${hope || ""}${rivalry}`,
    points: lead === "a" ? { a: leadHas, b: behindHas } : { a: behindHas, b: leadHas },
    rows: facts ? rowsFor(matchup, facts) : [],
  };
}


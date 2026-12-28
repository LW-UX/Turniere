const dartFields = new Map([
  ['MISS', { points: 0, ring: 0, number: 0 }],
  ...[1, 2, 3].flatMap(ring => Array.from({ length: 20 }, (_, i) => {
    const number = i + 1;
    return [' SDT'[ring] + number, { points: ring * number, ring, number }];
  })),
  ['S25', { points: 25, ring: 1, number: 25 }],
  ['D25', { points: 50, ring: 2, number: 25 }]
]);

const scoringFields = [...dartFields.keys()].slice(1);
const fieldPoints = field => dartFields.get(field).points;
const dartLabel = field => field === 'D25' ? 'Bull' : field === 'MISS' ? 'Miss' : field.replace(/^S/, '');
const doubleFinishes = scoringFields.filter(field => dartFields.get(field).ring === 2);
const doubleFinishPoints = new Set(doubleFinishes.map(fieldPoints));
const singleDartPoints = new Set([...dartFields.values()].map(hit => hit.points));
const nonDoublePoints = new Set([...dartFields.values()].filter(hit => hit.ring !== 2).map(hit => hit.points));
const visitTotals = new Set([0]);
for (let dart = 0; dart < 3; dart++) {
  for (const total of [...visitTotals]) {
    for (const field of scoringFields) visitTotals.add(total + fieldPoints(field));
  }
}

const preferredCheckoutRoutes = new Map([
  [50, 'D25'], [77, 'T15 D16'], [79, 'T13 D20'], [80, 'T16 D16'], [110, 'T20 D25']
]);
const preferredDoubles = [16, 20, 8, 10, 12, 18, 4, 6, 14, 2, 9, 15, 5, 7, 11, 13, 17, 19, 3, 1, 25];
const finishesByScore = new Map();
const shortestFinishByScore = new Map();
const regularTwoDartFinishes = new Set();
for (const last of doubleFinishes) {
  function addFinish(...setup) {
    const route = [...setup, last];
    const score = route.reduce((sum, field) => sum + fieldPoints(field), 0);
    const routes = finishesByScore.get(score) ?? [];
    routes.push(route);
    finishesByScore.set(score, routes);
    shortestFinishByScore.set(score, Math.min(shortestFinishByScore.get(score) ?? 3, route.length));
    if (setup.length === 1 && last !== 'D25') {
      const { ring, number } = dartFields.get(setup[0]);
      if (ring !== 2 && number !== 25) regularTwoDartFinishes.add(score);
    }
  }
  addFinish();
  for (const first of scoringFields) {
    addFinish(first);
    for (const second of scoringFields) addFinish(first, second);
  }
}

function singleMissCost(remaining, dartsLeft) {
  if (remaining <= 40 && doubleFinishPoints.has(remaining)) return 0;
  if (dartsLeft === 2 && remaining >= 3 && remaining <= 60) return 4;
  if (dartsLeft === 2 && regularTwoDartFinishes.has(remaining)) return 12;
  return shortestFinishByScore.get(remaining) <= dartsLeft ? 18 : 22;
}

function checkoutOptions(score, dartsLeft = 3) {
  const preferredRoute = preferredCheckoutRoutes.get(score);
  function rank(route) {
    const finish = route.at(-1);
    let difficultTargets = Number(finish === 'D25');
    let cost = preferredDoubles.indexOf(dartFields.get(finish).number);
    let remaining = score;
    for (const [index, field] of route.slice(0, -1).entries()) {
      const { ring, number, points } = dartFields.get(field);
      difficultTargets += Number(number === 25 || ring === 2);
      if (ring === 3) {
        const singleRest = remaining - number;
        const missCost = singleMissCost(singleRest, dartsLeft - index - 1) + singleRest / 6;
        // A treble miss is more important on the opening dart, before any targets have been hit.
        cost += missCost / (index + 1);
        if (field === 'T20' || field === 'T19') cost -= 6 / (index + 1);
        if (remaining <= 60) cost += 10;
      }
      remaining -= points;
    }
    const preferred = preferredRoute !== undefined && route.join(' ') === preferredRoute;
    return { route, preferred, difficultTargets, cost };
  }

  return (finishesByScore.get(score) ?? [])
    .filter(route => route.length <= dartsLeft)
    .map(rank)
    .sort((a, b) => Number(b.preferred) - Number(a.preferred)
      || a.difficultTargets - b.difficultTargets || a.route.length - b.route.length || a.cost - b.cost)
    .map(({ route }) => route);
}

function checkoutLengths(remaining) {
  const shortest = shortestFinishByScore.get(remaining);
  return shortest ? [1, 2, 3].slice(shortest - 1) : [];
}

function dartOutcome(remaining, fields) {
  let left = remaining;
  for (const [index, field] of fields.entries()) {
    const hit = dartFields.get(field);
    if (!hit || left < 2) return null;
    left -= hit.points;
    const bust = left < 0 || left === 1 || (left === 0 && hit.ring !== 2);
    if (bust || left === 0) {
      if (index !== fields.length - 1) return null;
      return { points: bust ? 0 : remaining, rest: bust ? remaining : 0, bust, checkout: !bust };
    }
  }
  return { points: remaining - left, rest: left, bust: false, checkout: false };
}

function evaluateVisit(remaining, visit) {
  if (Array.isArray(visit.fields)) {
    if (!visit.fields.length || visit.fields.length > 3) return null;
    const outcome = dartOutcome(remaining, visit.fields);
    if (!outcome || (visit.fields.length !== 3 && !outcome.bust && !outcome.checkout)) return null;
    return { ...outcome, darts: outcome.checkout ? visit.fields.length : 3, thrown: visit.fields.length };
  }
  if (!visitTotals.has(visit.total)) return null;
  if (visit.checkoutDarts !== undefined) {
    if (visit.total !== remaining || !checkoutLengths(remaining).includes(visit.checkoutDarts)) return null;
    return { points: remaining, rest: 0, bust: false, checkout: true, darts: visit.checkoutDarts, thrown: visit.checkoutDarts };
  }
  const left = remaining - visit.total;
  const bust = left < 2;
  return { points: bust ? 0 : visit.total, rest: bust ? remaining : left, bust, checkout: false, darts: 3, thrown: bust ? null : 3 };
}

function maxSumDoubleOpportunities(remaining, total, darts, checkout) {
  const opportunity = Number(doubleFinishPoints.has(remaining));
  if (darts === 1) {
    const valid = checkout ? doubleFinishPoints.has(total)
      : (total === remaining ? nonDoublePoints : singleDartPoints).has(total);
    return valid ? opportunity : -1;
  }

  let max = -1;
  for (const points of singleDartPoints) {
    const nextRest = remaining - points;
    const nextTotal = total - points;
    if (nextRest < 2 || nextTotal < 0 || nextTotal > 60 * (darts - 1)) continue;
    const next = maxSumDoubleOpportunities(nextRest, nextTotal, darts - 1, checkout);
    if (next >= 0) max = Math.max(max, opportunity + next);
    if (max === darts) break;
  }
  return max;
}

function doubleAttemptOptions(remaining, visit, outcome = evaluateVisit(remaining, visit)) {
  if (!outcome) return [];
  if (!finishesByScore.has(remaining)) return [0];

  let max = 0;
  if (Array.isArray(visit.fields)) {
    for (const field of visit.fields) {
      if (doubleFinishPoints.has(remaining)) max++;
      remaining -= fieldPoints(field);
    }
  } else if (outcome.bust) {
    max = Math.max(...[1, 2, 3].map(darts => maxSumDoubleOpportunities(remaining, visit.total, darts, false)));
    // The sum entry also accepts bust totals without an exact sequence ending on the bust dart.
    if (max < 0) max = 4 - checkoutLengths(remaining)[0];
  } else {
    max = maxSumDoubleOpportunities(remaining, visit.total, outcome.darts, outcome.checkout);
  }

  return [0, 1, 2, 3].slice(Number(outcome.checkout), max + 1);
}

function replayDarts(startPoints, winsNeeded, session) {
  if (![0, 1].includes(session.starter) || !Array.isArray(session.visits)) return null;
  const legs = [];
  const score = [0, 0];
  const newLeg = () => ({
    starter: (session.starter + legs.length) % 2, rest: [startPoints, startPoints], visits: []
  });
  let leg = newLeg();
  let active = leg.starter;
  for (const visit of session.visits) {
    if (!leg || !visit) return null;
    const before = leg.rest[active];
    const result = evaluateVisit(before, visit);
    if (!result) return null;
    const attempts = doubleAttemptOptions(before, visit, result);
    if (visit.doubleAttempts !== undefined && !attempts.includes(visit.doubleAttempts)) return null;
    const doubleAttempts = visit.doubleAttempts ?? (attempts.length === 1 ? attempts[0] : null);
    leg.rest[active] = result.rest;
    leg.visits.push({ ...visit, ...result, doubleAttempts, player: active, before });
    if (result.checkout) {
      score[active]++;
      legs.push({ ...leg, winner: active, score: [...score] });
      leg = score[active] === winsNeeded ? null : newLeg();
      active = leg?.starter ?? null;
    } else {
      active = 1 - active;
    }
  }
  return { legs, leg, score, active, finished: !leg };
}

const dartAverage = (points, darts) => darts ? points * 3 / darts : null;

function emptyDartTotals() {
  return {
    points: 0, darts: 0, firstNinePoints: 0, firstNineDarts: 0, visits: 0, busts: 0,
    highScore: 0, checkouts: 0, checkoutPoints: 0, highestCheckout: 0, bestLeg: null,
    doubleAttempts: 0, missingDoubleAttempts: 0,
    scores100: 0, scores140: 0, scores26OrLess: 0, legsAgainstThrow: 0,
    bands: [0, 0, 0, 0, 0, 0, 0]
  };
}

function summarizeDartTotals(totals) {
  return {
    ...totals, average: dartAverage(totals.points, totals.darts),
    firstNineAverage: dartAverage(totals.firstNinePoints, totals.firstNineDarts),
    checkoutAverage: totals.checkouts ? totals.checkoutPoints / totals.checkouts : null,
    checkoutRate: totals.doubleAttempts && !totals.missingDoubleAttempts ? totals.checkouts / totals.doubleAttempts : null
  };
}

function combineDartStats(parts) {
  const totals = emptyDartTotals();
  const additive = Object.keys(totals).filter(key => !['highScore', 'highestCheckout', 'bestLeg', 'bands'].includes(key));
  for (const part of parts.filter(Boolean)) {
    for (const key of additive) totals[key] += part[key] ?? 0;
    totals.highScore = Math.max(totals.highScore, part.highScore);
    totals.highestCheckout = Math.max(totals.highestCheckout, part.highestCheckout);
    if (part.bestLeg != null) totals.bestLeg = Math.min(totals.bestLeg ?? part.bestLeg, part.bestLeg);
    totals.bands = totals.bands.map((count, i) => count + part.bands[i]);
  }
  return summarizeDartTotals(totals);
}

function dartStats(legs, player) {
  const totals = emptyDartTotals();
  for (const leg of legs) {
    let count = 0;
    for (const visit of leg.visits.filter(visit => visit.player === player)) {
      totals.points += visit.points;
      totals.darts += visit.darts;
      totals.visits++;
      totals.busts += Number(visit.bust);
      totals.doubleAttempts += visit.doubleAttempts ?? 0;
      totals.missingDoubleAttempts += Number(visit.doubleAttempts == null);
      totals.highScore = Math.max(totals.highScore, visit.points);
      totals.scores100 += Number(visit.points >= 100);
      totals.scores140 += Number(visit.points >= 140);
      totals.scores26OrLess += Number(visit.points <= 26);
      const band = [180, 160, 140, 100, 60, 1, 0].findIndex(min => visit.points >= min);
      totals.bands[band]++;
      if (count < 3) {
        totals.firstNinePoints += visit.points;
        totals.firstNineDarts += visit.darts;
      }
      if (visit.checkout) {
        totals.checkouts++;
        totals.checkoutPoints += visit.points;
        totals.highestCheckout = Math.max(totals.highestCheckout, visit.points);
      }
      count++;
    }
    if (leg.winner === player) {
      totals.legsAgainstThrow += Number(leg.starter !== player);
      const darts = leg.visits.reduce((sum, visit) => sum + (visit.player === player ? visit.darts : 0), 0);
      totals.bestLeg = Math.min(totals.bestLeg ?? darts, darts);
    }
  }
  return summarizeDartTotals(totals);
}

function dartRecordFor(event, match) {
  const session = event.dartSessions?.[match.number];
  if (!session || session.startPoints !== event.startPoints || session.winsNeeded !== match.winsNeeded
    || !Array.isArray(session.names) || session.names.length !== 2
    || !session.names.every((name, i) => name === match.pairing[i])) return null;
  return session;
}

function dartMatchFor(event, match, session = dartRecordFor(event, match)) {
  if (!session?.startedAt) return null;
  const state = replayDarts(event.startPoints, match.winsNeeded, session);
  return state && (!session.finishedAt || state.finished) ? { session, state } : null;
}

const dartLiveDelay = 15_000;

function dartLiveScore(state) {
  const leg = state.leg ?? state.legs.at(-1);
  return {
    rest: leg.rest, legs: state.score, active: state.active,
    leg: state.legs.length + Number(!!state.leg)
  };
}

function publishedDartScore({ session, state }, now = Date.now()) {
  const pending = session.live;
  return pending?.publishAt > now ? pending.previous : dartLiveScore(state);
}

function scheduleDartLiveScore(previous, nextState, now = Date.now()) {
  if (!previous) return undefined;
  const visible = publishedDartScore(previous, now);
  if (JSON.stringify(visible) === JSON.stringify(dartLiveScore(nextState))) return undefined;
  return { previous: visible, publishAt: now + dartLiveDelay };
}

const dartStorageKey = event => 'turniere:darts:' + event.id;

function readDartSessions(event) {
  const saved = JSON.parse(localStorage.getItem(dartStorageKey(event)) ?? '{}');
  if (saved === null || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Dartzähler-Daten sind ungültig.');
  return saved;
}

function dartEvent(event, online) {
  if (event.dartOut !== 'double') return event;
  if (online) return {
    ...event, dartOnline: online,
    groups: event.groups.map(group => ({ ...group, placeholders: group.placeholders.map((name, i) =>
      online.slots[group.code + (i + 1)] ?? name) }))
  };
  try {
    return { ...event, dartSessions: readDartSessions(event) };
  } catch {
    return { ...event, dartStorageUnavailable: true };
  }
}

function withDartStorageLock(event, action) {
  const locks = navigator.locks;
  return locks ? locks.request(dartStorageKey(event), action) : action();
}

import { useEffect, useRef, useState } from 'react';
import { BattleError, reportChatTally } from '../lib/battleClient';
import { connectToChat, parseVote } from './twitchChat';
import { uniqueLeader } from './voteLeader';
import { addPunch, mergePunches, punchesAllowed } from './chatPunches';
import type { BattleRound, BattleSubmission } from '../types/battle';

/** How often the accumulated tally is pushed up. */
const REPORT_MS = 2000;
/** Longest pause after a failed report, so one error does not become a flood. */
const REPORT_MAX_MS = 30_000;

/** A tally of all zeros is not news. Sending it only burns a request. */
function tallyHasVotes(tally: Record<string, number>): boolean {
  return Object.values(tally).some((n) => n > 0);
}
/** How often a counting board tells the room tab it has taken over. */
const CLAIM_MS = 1000;
/** How long the room tab waits after the last claim before counting again. */
const CLAIM_TTL_MS = 3500;

type HandoffMessage =
  | { type: 'claim' }
  | { type: 'counts'; counts: Record<string, number> }
  | { type: 'ballots'; entries: [string, string][] };

/**
 * Turns Twitch chat into punches for the current matchup.
 *
 * Only runs for the host. The socket stays open for the whole time the room
 * is on screen, and 1 or 2 counts once the bout is playing or being judged.
 * Opening the socket at the bell dropped those votes: Twitch ignores a JOIN
 * that arrives before the connection is welcomed. Viewers type the number of
 * the song they want: 1 or 2 in a bracket matchup, or its place in the list
 * in a party round. Each valid 1 or 2 is a punch — spam adds more.
 *
 * Counts live in a ref. Chat can be fast, and the ring reads the running
 * tally immediately so a burst of 1s lands as a burst of punches rather
 * than one ballot that moves every couple of seconds.
 *
 * The host can have both the room tab and the board open, and a streamer
 * watches the board while the room tab sits in the background, where the
 * browser throttles its timers. A board passes `prefer` to take the count
 * over: it claims the round on a BroadcastChannel, the room tab hands its
 * counts across and stops reporting, and picks the count back up if the
 * board closes.
 */
export function useChatVotes({
  enabled,
  channel,
  round,
  submissions,
  token,
  prefer = false,
}: {
  enabled: boolean;
  channel: string | null;
  round: BattleRound | null;
  submissions: BattleSubmission[];
  token: string | null;
  prefer?: boolean;
}) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [connected, setConnected] = useState(false);

  const punches = useRef<Record<string, number>>({});
  const rate = useRef(new Map<string, number[]>());
  const roundIdRef = useRef<string | null>(null);
  const idsRef = useRef<string[]>([]);
  const countingRef = useRef(false);
  const preferRef = useRef(prefer);
  const claimedAt = useRef(0);
  const connectedRef = useRef(false);
  const enabledRef = useRef(enabled);
  const tokenRef = useRef(token);
  const reportWait = useRef(REPORT_MS);
  const reportBlocked = useRef(false);

  const roundId = round?.id ?? null;
  roundIdRef.current = roundId;
  // Ordering has to match what viewers see on the overlay, since they are
  // voting by position. submissions arrives already ordered.
  idsRef.current = submissions.map((s) => s.id);
  // The fight is on during judging. Playing is the walkouts; votes still
  // count then, because the bell and the phase change are not the same
  // moment and chat starts typing as soon as the bout is on screen.
  countingRef.current = round?.phase === 'judging' || round?.phase === 'playing';
  preferRef.current = prefer;
  enabledRef.current = enabled;
  tokenRef.current = token;

  const yielding = () => !preferRef.current && Date.now() - claimedAt.current < CLAIM_TTL_MS;

  useEffect(() => {
    punches.current = {};
    rate.current.clear();
    setCounts({});
  }, [roundId]);

  // Host only. A board opened in a seat that is not the host used to claim
  // the round anyway and push an empty tally the server rejects.
  const sendTally = (id: string, tally: Record<string, number>) => {
    const seat = tokenRef.current;
    if (!enabledRef.current || !seat || reportBlocked.current || !tallyHasVotes(tally)) return;
    void reportChatTally(seat, id, tally)
      .then(() => {
        reportWait.current = REPORT_MS;
      })
      .catch((err: unknown) => {
        if (err instanceof BattleError && err.code === 'BATTLE_HOST_ONLY') {
          reportBlocked.current = true;
          return;
        }
        reportWait.current = Math.min(reportWait.current * 2, REPORT_MAX_MS);
      });
  };

  // The board takes the count when it is open. It has to keep asking, and
  // the room tab has to answer every time: answering only the first claim
  // left every later 1 and 2 on the room tab, which had stopped reporting.
  useEffect(() => {
    if (!enabled || !roundId || typeof BroadcastChannel === 'undefined') return;
    const handoff = new BroadcastChannel(`tb-chat-votes:${roundId}`);
    handoff.onmessage = (e: MessageEvent<HandoffMessage>) => {
      const msg = e.data;
      if (!msg) return;
      if (msg.type === 'claim' && !preferRef.current) {
        claimedAt.current = Date.now();
        handoff.postMessage({ type: 'counts', counts: { ...punches.current } });
      } else if (msg.type === 'counts' && preferRef.current && !connectedRef.current) {
        // This tab owns the count once its own socket is in the channel.
        // Until then, take the room tab's tally. Merging on top of a live
        // socket double-counts, because both tabs saw the same "1".
        punches.current = mergePunches(punches.current, msg.counts);
        const id = roundIdRef.current;
        if (id && countingRef.current) {
          setCounts({ ...punches.current });
          sendTally(id, punches.current);
        }
      } else if (msg.type === 'ballots' && preferRef.current) {
        const incoming: Record<string, number> = {};
        for (const [, submissionId] of msg.entries) {
          incoming[submissionId] = (incoming[submissionId] ?? 0) + 1;
        }
        punches.current = mergePunches(punches.current, incoming);
      }
    };
    const claim = prefer ? setInterval(() => handoff.postMessage({ type: 'claim' }), CLAIM_MS) : null;
    if (prefer) handoff.postMessage({ type: 'claim' });
    return () => {
      if (claim) clearInterval(claim);
      handoff.close();
    };
  }, [enabled, roundId, prefer]);

  // One socket for the whole time the host has the room open. Opening a
  // fresh one when the phase flipped to judging meant the fight started
  // against a connection that had not joined the channel yet, so every
  // "1" and "2" in that window was dropped.
  useEffect(() => {
    if (!enabled || !channel || !token) return;

    reportBlocked.current = false;
    reportWait.current = REPORT_MS;
    let lastReport = 0;

    const tallied = () => {
      const next: Record<string, number> = {};
      for (const id of idsRef.current) next[id] = punches.current[id] ?? 0;
      return next;
    };

    const flush = () => {
      const id = roundIdRef.current;
      const ids = idsRef.current;
      if (!id || !countingRef.current || ids.length === 0) return;
      const next = tallied();
      setCounts(next);
      if (yielding() || reportBlocked.current) return;
      lastReport = Date.now();
      sendTally(id, next);
    };

    const conn = connectToChat(
      channel,
      (msg) => {
        if (!countingRef.current) return;
        const ids = idsRef.current;
        if (ids.length === 0) return;
        const choice = parseVote(msg.text, ids.length);
        if (choice === null) return;
        const gate = punchesAllowed(rate.current.get(msg.user) ?? [], Date.now());
        rate.current.set(msg.user, gate.recent);
        if (!gate.ok) return;
        const target = ids[choice - 1];
        if (!target) return;
        punches.current = addPunch(punches.current, target);
        setCounts(tallied());
        if (Date.now() - lastReport >= REPORT_MS) flush();
      },
      (up) => {
        connectedRef.current = up;
        setConnected(up);
      }
    );

    let timer = 0;
    const tick = () => {
      flush();
      if (reportBlocked.current) return;
      timer = window.setTimeout(tick, reportWait.current);
    };
    timer = window.setTimeout(tick, reportWait.current);

    return () => {
      conn.close();
      window.clearTimeout(timer);
      connectedRef.current = false;
      setConnected(false);
    };
  }, [enabled, channel, token]);

  /** Submission id with a strict lead, or null if chat has not decided. */
  const leader = uniqueLeader(counts);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return { counts, connected, leader, total };
}

import { AbilityButton } from "./AbilityButton";
import { BattleResult, FieldNotes } from "./BattleParts";
import { Combatant } from "./Combatant";
import { shortLine, turnView } from "./battleView";
import { useCombatFeedback } from "./useCombatFeedback";
import { useCombatSounds } from "./useCombatSounds";
import { useThreatPreview } from "./useThreatPreview";
import { useEffect, useRef, useState } from "react";
import { IntentArrows } from "./IntentArrows";
import { useEnemyPhase } from "./useEnemyPhase";
import { pace } from "./storage";
import { expeditionById, roomTier } from "./expeditions";

import { useT } from "./i18n";
import { translateEngine } from "./engineText";
import { ROOM_NAMES as roomNames, ROOM_PATH } from "./uiText";

import {
  ENERGY_PER_TURN,
  endTurn,
  isDamaging,
  slotsOf,
  type Ability,
  type Run,
} from "./game";

/** How long the controls stay locked after an action, so its effects can be read. */
const ACTION_MS = 700;

/**
 * One battle: the field, the skills panel, results and the log. It owns the
 * purely visual state (selection, hover, previews) and remounts for every new
 * run or room, so none of that state leaks between fights.
 */
export function Battle({
  run,
  practice,
  firstEnding,
  locked,
  turnLocked,
  onRun,
  onLeave,
  onContinue,
}: {
  run: Run;
  practice: boolean;
  /** This win is the first of an Expedition with an ending. */
  firstEnding?: boolean;
  /** The tutorial is explaining something: no actions until it moves on. */
  locked: boolean;
  turnLocked: boolean;
  onRun: (next: Run) => void;
  onLeave: () => void;
  onContinue: () => void;
}) {
  const { t } = useT();
  const roomCount = expeditionById(run.expedition).rooms.length;
  const [target, setTarget] = useState("");
  const battlefieldRef = useRef<HTMLDivElement>(null);
  // The round the screen showed before the last action, so a new round gets its banner.
  const [fromRound, setFromRound] = useState(0);
  const phase = useEnemyPhase(run, fromRound);
  const { phasing, bannerRound, actingId, introShown } = phase;
  const { enemyTurn, enemyAction } = phase;
  const view = turnView(run, target);
  const actorName = t(
    run.enemies.find((u) => u.id === enemyAction?.actorId)?.name ?? "Enemy",
  );
  const { currentId, current, units, canSelectFallen, nextCat, targetUnit } =
    view;
  const {
    previewing,
    noteEnemy,
    noteIntent,
    arrowEntries,
    markedIds,
    aimedIds,
    hoverProps,
    setAim,
    threatsButton,
  } = useThreatPreview(run, target, view, phasing);
  // The run already holds the final state, so while enemy turns play the
  // highlight follows the acting enemy and the next cat waits for them.
  const turnId = phasing ? actingId : currentId;
  const energyNow = run.party.find((u) => u.id === currentId)?.energy ?? 0;
  const feedback = useCombatFeedback(run, phase);
  useCombatSounds(run, phase);
  // A short pause after each action so its animations can be followed.
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setBusy(false), pace(ACTION_MS));
    return () => clearTimeout(timer);
  }, [busy, run]);
  const applyCombatAction = (next: Run, ability?: Ability) => {
    if (next === run) return;
    setBusy(true);
    setFromRound(run.round);
    const attacking = ability && isDamaging(ability);
    const sameTurn =
      next.status === "combat" &&
      next.room === run.room &&
      next.round === run.round &&
      next.turn === run.turn &&
      next.order[next.turn] === run.order[run.turn];
    const keepTarget =
      attacking &&
      sameTurn &&
      next.enemies.some((unit) => unit.id === target && unit.hp > 0);
    onRun(next);
    if (!keepTarget) setTarget("");
  };
  return (
    <>
      <header className="battle-header">
        <div>
          <span className="eyebrow">
            {t("THE HOLLOW BELOW / CHAMBER 0{n}", { n: run.room + 1 })}
          </span>
          <h1>{t(roomNames[roomTier(run.room, run.expedition)]!)}</h1>
          {practice && (
            <span className="practice-badge">
              {t("PRACTICE BATTLE · nothing is saved")}
            </span>
          )}
        </div>
      </header>
      <nav className="room-path" aria-label={t("Expedition progress")}>
        {Array.from(
          { length: roomCount },
          (_, index) => ROOM_PATH[roomTier(index, run.expedition)]!,
        ).map((room, index) => (
          <span
            key={room}
            className={
              index === run.room ? "current" : index < run.room ? "cleared" : ""
            }
          >
            {index < run.room ? "×" : `0${index + 1}`} {t(room)}
          </span>
        ))}
      </nav>
      <div className="battle-layout">
        <main>
          <div
            className={`battlefield ${run.expedition}`}
            ref={battlefieldRef}
            data-previewing={previewing ? "true" : "false"}
          >
            {run.status === "combat" && !phasing && (
              <button
                type="button"
                className="threats-button"
                data-testid="threats-button"
                aria-pressed={threatsButton.pressed}
                {...threatsButton.bind}
              >
                {t("Threats")}
              </button>
            )}
            {introShown && (
              <div className="intro-banner" role="status">
                {t("The enemies strike first!")}
              </div>
            )}
            {bannerRound > 0 && (
              <div className="round-banner" role="status" key={bannerRound}>
                <span>{t("ROUND {n}", { n: bannerRound })}</span>
              </div>
            )}
            <div className="battle-team allies">
              {run.party.map((unit) => (
                <Combatant
                  key={unit.id}
                  unit={unit}
                  units={units}
                  taunting={run.tauntId === unit.id}
                  sprite={unit.id}
                  gear={slotsOf(run, unit.id).filter(Boolean)}
                  showEnergy
                  turn={unit.id === turnId ? "active" : ""}
                  targeted={unit.id === target}
                  marked={markedIds.has(unit.id)}
                  aimed={aimedIds.has(unit.id)}
                  feedback={feedback}
                  hover={hoverProps}
                  disabled={unit.hp <= 0 && !canSelectFallen}
                  onTarget={() => setTarget(unit.id)}
                >
                  {unit.id === currentId &&
                    run.status === "combat" &&
                    !phasing && (
                      <span
                        className="turn-banner"
                        key={`${run.round}:${run.turn}`}
                      >
                        {t("Your turn!")}
                      </span>
                    )}
                </Combatant>
              ))}
            </div>
            <div className="battle-team enemies">
              {run.enemies.map((unit) => (
                <Combatant
                  key={unit.id}
                  unit={unit}
                  units={units}
                  taunting={run.tauntId === unit.id}
                  sprite={
                    run.expedition === "vault" &&
                    unit.name === "Bone sentry" &&
                    run.room === expeditionById("vault").rooms.length - 1
                      ? "Bone captain"
                      : unit.name
                  }
                  expedition={run.expedition}
                  turn={unit.id === actingId ? "acting" : ""}
                  targeted={unit.id === target}
                  marked={markedIds.has(unit.id)}
                  aimed={aimedIds.has(unit.id)}
                  feedback={feedback}
                  hover={hoverProps}
                  disabled={unit.hp <= 0}
                  onTarget={() => setTarget(unit.id)}
                />
              ))}
            </div>
            <IntentArrows
              containerRef={battlefieldRef}
              entries={arrowEntries}
              version={run.eventId}
            />
          </div>
          <div className="initiative" aria-label={t("Initiative order")}>
            <span className="queue-label">{t("TURN ORDER")}</span>
            {run.order.map((id) => (
              <span
                className={`${id === turnId ? "current" : ""} ${units.find((unit) => unit.id === id)?.hp === 0 ? "fallen" : ""}`}
                key={id}
              >
                {t(units.find((unit) => unit.id === id)?.name ?? id)}
              </span>
            ))}
          </div>
          {(run.status === "combat" || enemyTurn) && (
            <section
              className={`command-deck ${enemyTurn ? "enemy-phase" : ""}`}
            >
              {enemyTurn && (
                <div className="enemy-turn" data-testid="enemy-turn">
                  <span className="eyebrow">{t("ENEMY TURN")}</span>
                  {enemyAction && (
                    <>
                      <h3>{actorName}</h3>
                      {enemyAction.lines.map((line, index) => (
                        <p key={index}>
                          {shortLine(translateEngine(t, line), actorName)}
                        </p>
                      ))}
                    </>
                  )}
                </div>
              )}
              <div className="command-heading">
                <span className="eyebrow">{t("YOUR MOVE")}</span>
                <h2>{current?.name ?? t("Enemy")}</h2>
                <p>
                  {canSelectFallen
                    ? t("Heal your team or select a fallen ally to revive.")
                    : targetUnit
                      ? t("Target: {name}", { name: t(targetUnit.name) })
                      : t("Click a character to target, then pick an action.")}
                </p>
                {noteEnemy && noteIntent && (
                  <p className="intent-note" data-testid="intent-note">
                    {t("{name} next turn:", { name: t(noteEnemy.name) })}{" "}
                    <strong>{t(noteIntent.label)}</strong>
                    {noteIntent.targetId &&
                      ` → ${run.party.find((u) => u.id === noteIntent.targetId)?.name}${noteIntent.redirected ? ` (${t("Taunt")})` : ""}`}
                    {noteIntent.mirageId &&
                      ` → ${t(run.enemies.find((u) => u.id === noteIntent.mirageId)?.name ?? "")} (${t("Mirage")})`}
                    {noteIntent.allyId &&
                      ` → ${t(run.enemies.find((u) => u.id === noteIntent.allyId)?.name ?? "")}`}
                    {!noteIntent.targetId &&
                      !noteIntent.allyId &&
                      !noteIntent.mirageId &&
                      noteIntent.kind === "attack" &&
                      ` → ${t("a new random cat")}`}
                    {noteIntent.warns && (
                      <>
                        {" "}
                        <em>
                          {t(
                            "Warning: a blow to the whole team comes next round.",
                          )}
                        </em>
                      </>
                    )}
                  </p>
                )}
              </div>
              <div className="actions">
                <div className="turn-side">
                  <div
                    className="round-counter"
                    aria-label={t("Energy")}
                    title={t(
                      "Each Companion gets 3 energy when its own turn begins. Unspent energy is lost when the turn ends.",
                    )}
                  >
                    <span className="ap-label">{t("ENERGY")}</span>
                    <span>{t("ROUND {n}", { n: run.round })}</span>
                    <strong data-testid="energy-current">
                      {energyNow}
                      <small> / {Math.max(energyNow, ENERGY_PER_TURN)}</small>
                    </strong>
                    <span className="ap-note">{t("Per Companion")}</span>
                    <span className="ap-pips" aria-hidden="true">
                      {Array.from(
                        { length: Math.max(energyNow, ENERGY_PER_TURN) },
                        (_, index) => (
                          <i
                            key={index}
                            className={index < energyNow ? "on" : ""}
                          />
                        ),
                      )}
                    </span>
                  </div>
                  <button
                    className="quiet end-turn"
                    data-testid="end-turn"
                    disabled={phasing || busy || turnLocked}
                    onClick={() => applyCombatAction(endTurn(run))}
                  >
                    {nextCat
                      ? t("Pass to {name}", { name: nextCat.name })
                      : t("End turn")}
                  </button>
                </div>
                {/* Every cat's skills share one cell, so the deck keeps the tallest height. */}
                <div className="ability-stack">
                  {run.party.map((unit) => {
                    const live = unit.id === current?.id;
                    // A hidden grid is drawn as if it were that cat's turn, so it is as tall as it will be.
                    const view = live
                      ? run
                      : {
                          ...run,
                          turn: Math.max(0, run.order.indexOf(unit.id)),
                          party: run.party.map((u) =>
                            u.id === unit.id
                              ? {
                                  ...u,
                                  energy: ENERGY_PER_TURN + u.bonusEnergy,
                                }
                              : u,
                          ),
                        };
                    return (
                      <div
                        key={unit.id}
                        className={live ? "ability-grid" : "ability-grid ghost"}
                        aria-hidden={live ? undefined : true}
                        inert={!live}
                      >
                        {unit.abilities.map((ability) => (
                          <AbilityButton
                            key={ability.id}
                            run={view}
                            current={unit}
                            ability={ability}
                            target={target}
                            locked={phasing || busy || locked}
                            onAim={setAim}
                            onAct={applyCombatAction}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
          {!phasing && (
            <BattleResult
              run={run}
              practice={practice}
              firstEnding={firstEnding}
              onContinue={onContinue}
              onLeave={onLeave}
            />
          )}
        </main>
        <FieldNotes run={run} onLeave={onLeave} />
      </div>
    </>
  );
}

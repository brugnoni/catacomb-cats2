import { useEffect, useState } from "react";
import { loadTutorialSeen, saveTutorialSeen } from "./i18n";
import type { Run } from "./game";
import {
  TUTORIAL_STEPS,
  gateDone,
  practiceMapRun,
  practiceRun,
} from "./tutorialSteps";

const MAP_STEP = TUTORIAL_STEPS.findIndex((s) => s.phase === "map");

/**
 * The tutorial: the one-time offer, the step the player is on, the practice battle and
 * practice map, and the highlighted spot. Both practice parts are ordinary Runs that the
 * parent starts and drops through the callbacks, so progress is never touched.
 */
export function useTutorial({
  run,
  showFaq,
  onCloseFaq,
  startRun,
  onLeavePractice,
}: {
  run: Run | null;
  showFaq: boolean;
  onCloseFaq: () => void;
  startRun: (make: () => Run, after?: () => void) => Promise<void>;
  /** Drops the practice Run and returns to the lobby. */
  onLeavePractice: () => void;
}) {
  // Offered once to everyone; the seen flag lives with the language setting.
  const [offer, setOffer] = useState(() => !loadTutorialSeen());
  const [step, setStep] = useState<number | null>(null);
  const [practice, setPractice] = useState(false);
  const tutorial = step !== null;
  const endTutorial = () => {
    saveTutorialSeen();
    setOffer(false);
    setStep(null);
    if (practice) {
      setPractice(false);
      onLeavePractice();
    }
  };
  const startTutorial = () => {
    onCloseFaq();
    saveTutorialSeen();
    setOffer(false);
    if (practice) {
      endTutorial();
      return;
    }
    setStep(0);
  };
  // A step that asks the player to act is skipped once they have done it,
  // unless it has a button of its own to press afterwards.
  const done = (index: number) => {
    const gate = TUTORIAL_STEPS[index]?.gate;
    return !!gate && !!run && gateDone(gate, run);
  };
  let stepIndex = step ?? 0;
  while (
    tutorial &&
    stepIndex < TUTORIAL_STEPS.length - 1 &&
    TUTORIAL_STEPS[stepIndex]!.gate &&
    !TUTORIAL_STEPS[stepIndex]!.next &&
    done(stepIndex)
  )
    stepIndex++;
  // Kept, so a gate that stops being true later does not bring the step back.
  if (tutorial && stepIndex !== step) setStep(stepIndex);
  const current = tutorial ? TUTORIAL_STEPS[stepIndex] : undefined;
  const waiting = !!current?.gate && !done(stepIndex);
  const startPracticeMap = () =>
    void startRun(practiceMapRun, () => setStep(MAP_STEP));
  const nextTutorialStep = () => {
    if (!current) return;
    if (current.next === "finish") endTutorial();
    else if (current.next === "map") startPracticeMap();
    else if (current.next === "practice")
      void startRun(practiceRun, () => {
        setPractice(true);
        setStep(stepIndex + 1);
      });
    else setStep(stepIndex + 1);
  };
  // Outline what the current step is about.
  const spot = showFaq ? undefined : current?.spot;
  useEffect(() => {
    if (!spot) return;
    const found = [...document.querySelectorAll(spot)];
    found.forEach((el) => el.classList.add("tutorial-spot"));
    found[0]?.scrollIntoView({ block: "center", behavior: "smooth" });
    return () => found.forEach((el) => el.classList.remove("tutorial-spot"));
  }, [spot, run?.status, run?.room, stepIndex]);
  // Skills only work on the steps that ask for them, so the room cannot be won
  // early; the turn button also works on those steps.
  const inBattleStep =
    !!run && run.status === "combat" && current?.phase === "battle";
  const acts =
    current?.gate === "attack" ||
    current?.gate === "support" ||
    current?.gate === "reward";
  const locked = inBattleStep && !acts;
  const turnLocked = inBattleStep && !current?.gate;
  return {
    offer,
    locked,
    turnLocked,
    tutorial,
    practice,
    stepIndex,
    waiting,
    startTutorial,
    endTutorial,
    nextTutorialStep,
    startPracticeMap,
  };
}

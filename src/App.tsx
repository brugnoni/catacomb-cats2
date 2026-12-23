import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Faq } from "./Faq";
import { playSound, runSound } from "./audio";
import { SoundPanel } from "./SoundPanel";
import { useMusic } from "./useMusic";
import { claimAchievements, unlockMessage } from "./achievements";

import { LanguageScreen } from "./LanguageScreen";
import { Lobby } from "./Lobby";
import { SkinsContext } from "./Sprite";
import { Battle } from "./Battle";
import { MapPick } from "./MapPick";
import { CampfirePick } from "./CampfirePick";
import { VendorPick } from "./VendorPick";
import { EventPick } from "./EventPick";
import { BoonPick } from "./BoonPick";
import { RelicPick } from "./RelicPick";
import { useTutorial } from "./useTutorial";
import {
  EXPEDITION_KEY,
  PARTY_KEY,
  SAVE_KEY,
  loadParty,
  loadProgress,
  loadRunLog,
  recordRun,
  runCrit,
  runGear,
  runGold,
  runMap,
  runBoons,
  runRelics,
  runSeed,
} from "./storage";
import { TutorialCoach, TutorialOffer } from "./Tutorial";
import { preloadArt } from "./preload";

import { EXPEDITIONS, expeditionUnlocked } from "./expeditions";

import {
  LangContext,
  loadLang,
  makeT,
  saveLang,
  useT,
  type Lang,
} from "./i18n";
import {
  createRun,
  nextRoom,
  pickBoon,
  pickRelic,
  fortuneReroll,
  chooseNode,
  buyVendorItem,
  rerollVendor,
  leaveVendor,
  rest,
  study,
  chooseEventOption,
  continueEvent,
  claimRewards,
  equipGear,
  unequipGear,
  holdLootSeed,
  releaseLootSeed,
  DIFFICULTIES,
  type Difficulty,
  type Run,
  type Progress,
} from "./game";

export default function App() {
  const [lang, setLang] = useState<Lang | null>(loadLang);
  const pick = (next: Lang) => {
    saveLang(next);
    setLang(next);
  };
  useEffect(() => {
    document.documentElement.lang = lang ?? "en";
  }, [lang]);
  if (lang === null) return <LanguageScreen onPick={pick} />;
  return (
    <LangContext.Provider value={{ lang, t: makeT(lang) }}>
      <Game onLanguage={pick} />
    </LangContext.Provider>
  );
}
function Game({ onLanguage }: { onLanguage: (lang: Lang) => void }) {
  const { lang, t } = useT();
  const [progress, setProgress] = useState(loadProgress);
  const [party, setParty] = useState<string[]>(loadParty);
  useEffect(() => {
    try {
      localStorage.setItem(PARTY_KEY, JSON.stringify(party));
    } catch {
      /* The party simply is not remembered. */
    }
  }, [party]);
  const [run, setRun] = useState<Run | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  // A save with fewer unlocks than the choice (an import) falls back to Normal.
  const level =
    DIFFICULTIES.indexOf(difficulty) <= progress.unlockedDifficulty
      ? difficulty
      : "normal";
  const [chosenExpedition, setExpedition] = useState(
    () => localStorage.getItem(EXPEDITION_KEY) ?? "",
  );
  // An unknown or locked choice (an import) falls back to the first Expedition.
  const destination =
    EXPEDITIONS.find(
      (e) => e.id === chosenExpedition && expeditionUnlocked(progress, e),
    ) ?? EXPEDITIONS[0]!;
  useEffect(() => {
    try {
      localStorage.setItem(EXPEDITION_KEY, destination.id);
    } catch {
      /* The choice simply is not remembered. */
    }
  }, [destination.id]);
  // Battle remounts for every room; its scroll position is put back before paint.
  const keptScroll = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (keptScroll.current === null) return;
    window.scrollTo(0, keptScroll.current);
    keptScroll.current = null;
  }, [run?.room]);
  useMusic(run);
  const [notice, setNotice] = useState("");
  const [showFaq, setShowFaq] = useState(false);
  // True while the battle art loads before a run begins.
  const [entering, setEntering] = useState(false);
  const startRun = async (make: () => Run, after?: () => void) => {
    if (entering) return;
    setEntering(true);
    await preloadArt();
    setEntering(false);
    setRun(make());
    after?.();
  };
  const {
    offer,
    locked,
    turnLocked,
    tutorial,
    practice,
    stepIndex,
    startTutorial,
    endTutorial,
    waiting,
    nextTutorialStep,
    startPracticeMap,
  } = useTutorial({
    run,
    showFaq,
    onCloseFaq: () => setShowFaq(false),
    startRun,
    onLeavePractice: () => setRun(null),
  });
  const storeProgress = (next: Progress) => {
    setProgress(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      setNotice(
        t(
          "Your browser could not save progress. Keep this tab open to continue.",
        ),
      );
    }
  };
  // Rewards are banked the moment the Run ends, not when the player leaves.
  const updateRun = (next: Run) => {
    const sound = run && runSound(run, next);
    if (sound) playSound(sound);
    setRun(next);
    if (practice) return;
    recordRun(next);
    if (next.status === "victory" || next.status === "defeat") {
      const banked = releaseLootSeed(claimRewards(progress, next), next);
      const claimed = claimAchievements(banked, loadRunLog());
      if (claimed !== banked) setNotice(unlockMessage(banked, claimed, t));
      storeProgress(claimed);
    }
  };
  // Equipping plays its own sound, and only when it changed something.
  const wear = (from: Run, cat: string, gear: string, slot?: number) => {
    const next = equipGear(from, cat, gear, slot);
    if (next !== from) playSound("equip");
    updateRun(next);
  };
  const choose = (id: string) =>
    setParty((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : previous.length < 3
          ? [...previous, id]
          : previous,
    );
  const leave = () => {
    if (practice) {
      endTutorial();
      return;
    }
    setNotice(
      run?.status === "victory"
        ? t("Expedition complete. Your treasures are safely home.")
        : t("The expedition is over. Your banked treasures are safe."),
    );
    // Stored again so a failed save at the end of a Run is retried and reported.
    if (run?.status === "victory" || run?.status === "defeat")
      storeProgress(progress);
    setRun(null);
  };
  return (
    <SkinsContext.Provider value={progress.skins}>
      <div className={`app ${run ? "battle-mode" : "lobby-mode"}`}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              ✣
            </span>{" "}
            CATACOMB CATS <small>{t("THE HOLLOW BELOW")}</small>
          </div>
          <div className="top-meta">
            <span className="location-tag">
              {run
                ? t("DEPTH 0{n}", { n: run.room + 1 })
                : t("CAMP / THE BURROW")}
            </span>
            <span className="currency">
              {progress.fishbones} {t("Fishbones")}
            </span>
            <label className="lang-switch">
              <span>{t("Language")}</span>
              <select
                aria-label={t("Language")}
                value={lang}
                onChange={(event) => onLanguage(event.target.value as Lang)}
              >
                <option value="en">English</option>
                <option value="es">Español</option>
              </select>
            </label>
            <button
              className="faq-nav quiet"
              disabled={Boolean(run) && !practice}
              title={
                run && !practice
                  ? t("Finish or retreat from the expedition first.")
                  : undefined
              }
              onClick={startTutorial}
            >
              {t("Tutorial")}
            </button>
            <button
              className="faq-nav quiet"
              aria-expanded={showFaq}
              onClick={() => setShowFaq(!showFaq)}
            >
              {t("Field Guide")}
            </button>
            <SoundPanel />
          </div>
        </header>
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}
        {showFaq && <Faq onClose={() => setShowFaq(false)} />}
        {!showFaq && !run && (
          <Lobby
            progress={progress}
            party={party}
            entering={entering}
            difficulty={level}
            onDifficulty={setDifficulty}
            expedition={destination.id}
            onExpedition={setExpedition}
            onChoose={choose}
            onStore={storeProgress}
            onNotice={setNotice}
            onEnter={() => {
              setNotice("");
              const expedition = destination.id;
              // Saved before any offer is seen, so leaving cannot re-roll it.
              const held = holdLootSeed(progress, expedition, runSeed());
              storeProgress(held);
              void startRun(() =>
                createRun(held, party, runSeed(), {
                  crit: runCrit(),
                  relics: runRelics(),
                  boons: runBoons(),
                  map: runMap(),
                  gear: runGear(),
                  gold: runGold(),
                  expedition,
                  difficulty: level,
                  lootSeed: held.lootSeeds![expedition],
                }),
              );
            }}
          />
        )}
        {run?.status === "map" && !showFaq && (
          <MapPick
            run={run}
            onPick={(index) => updateRun(chooseNode(run, index))}
            only={practice ? 0 : undefined}
            onEquip={(cat, gear, slot) => wear(run, cat, gear, slot)}
            onUnequip={(cat, slot) => updateRun(unequipGear(run, cat, slot))}
            onLeave={leave}
          />
        )}
        {run?.status === "campfire" && !showFaq && (
          <CampfirePick
            run={run}
            onRest={() => updateRun(rest(run))}
            onStudy={() => updateRun(study(run))}
            onLeave={leave}
          />
        )}
        {run?.status === "vendor" && !showFaq && (
          <VendorPick
            run={run}
            onBuy={(i) => updateRun(buyVendorItem(run, i))}
            onReroll={() => updateRun(rerollVendor(run))}
            onEquip={(cat, gear, slot) => wear(run, cat, gear, slot)}
            onUnequip={(cat, slot) => updateRun(unequipGear(run, cat, slot))}
            onContinue={() =>
              practice ? leave() : updateRun(leaveVendor(run))
            }
            onLeave={leave}
          />
        )}
        {run?.status === "event" && !showFaq && (
          <EventPick
            run={run}
            onChoose={(i) => updateRun(chooseEventOption(run, i))}
            onContinue={() => updateRun(continueEvent(run))}
            onLeave={leave}
          />
        )}
        {run?.status === "relic" && !showFaq && (
          <RelicPick
            run={run}
            onPick={(name) => updateRun(pickRelic(run, name))}
            onFortune={() => updateRun(fortuneReroll(run))}
            onLeave={leave}
          />
        )}
        {run?.status === "boon" && !showFaq && (
          <BoonPick
            run={run}
            onPick={(name) => updateRun(pickBoon(run, name))}
          />
        )}
        {run &&
          run.status !== "relic" &&
          run.status !== "map" &&
          run.status !== "campfire" &&
          run.status !== "vendor" &&
          run.status !== "event" &&
          run.status !== "boon" && (
            // Kept mounted behind the field guide so the selection and previews survive.
            <div style={{ display: showFaq ? "none" : "contents" }}>
              <Battle
                key={`${run.id}:${run.room}`}
                run={run}
                practice={practice}
                firstEnding={
                  (progress.expeditionWins[run.expedition] ?? 0) === 1
                }
                locked={locked}
                turnLocked={turnLocked}
                onRun={updateRun}
                onLeave={leave}
                onContinue={() => {
                  if (practice) startPracticeMap();
                  else {
                    keptScroll.current = window.scrollY;
                    // Enemies that act first can already end the Run here.
                    updateRun(nextRoom(run));
                  }
                }}
              />
            </div>
          )}
        <footer className="footer">
          <span>
            CATACOMB CATS <span className="footer-dot">·</span> {t("CHAPTER I")}
          </span>
          <span>
            {run ? t("NO WAY OUT BUT THROUGH") : t("THE FIRE IS STILL BURNING")}
          </span>
          <span>{t("LOCAL SAVE")}</span>
        </footer>
      </div>
      {entering && (
        <div className="entering-overlay" role="status">
          {t("Entering the dungeon…")}
        </div>
      )}
      {offer && !run && !showFaq && !tutorial && (
        <TutorialOffer onStart={startTutorial} onLater={() => endTutorial()} />
      )}
      {tutorial && !showFaq && (
        <TutorialCoach
          index={stepIndex}
          waiting={waiting}
          onNext={nextTutorialStep}
          onSkip={() => endTutorial()}
        />
      )}
    </SkinsContext.Provider>
  );
}

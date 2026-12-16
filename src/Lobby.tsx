import { useRef } from "react";
import { CatCard } from "./CatCard";
import { SaveFile } from "./SaveFile";
import { CampShop } from "./CampShop";
import { CampAchievements } from "./CampAchievements";
import { SkillPool } from "./SkillPool";
import { Sprite } from "./Sprite";
import { useT } from "./i18n";
import { DifficultyPick } from "./DifficultyPick";
import { CATS, lampBoost, type Difficulty, type Progress } from "./game";
import { expeditionById, OFFERED_EXPEDITIONS } from "./expeditions";
import { ExpeditionPick } from "./ExpeditionPick";

/** The camp: choose the party, equip and enter the dungeon. */
export function Lobby({
  progress,
  party,
  entering,
  difficulty,
  onDifficulty,
  expedition,
  onExpedition,
  onChoose,
  onStore,
  onNotice,
  onEnter,
}: {
  progress: Progress;
  party: string[];
  /** True while the battle art loads, so the entrance is locked. */
  entering: boolean;
  difficulty: Difficulty;
  onDifficulty: (difficulty: Difficulty) => void;
  expedition: string;
  onExpedition: (expedition: string) => void;
  onChoose: (catId: string) => void;
  onStore: (next: Progress) => void;
  onNotice: (message: string) => void;
  onEnter: () => void;
}) {
  const { t } = useT();
  const lamp = useRef({ clicks: 0, last: 0 });
  // Easter egg: 10 quick clicks on the lantern in the art (a testing shortcut).
  const clickLamp = () => {
    const now = Date.now();
    const state = lamp.current;
    state.clicks = now - state.last > 1500 ? 1 : state.clicks + 1;
    state.last = now;
    if (state.clicks < 10) return;
    state.clicks = 0;
    const next = lampBoost(progress);
    if (next === progress) return;
    onStore(next);
    onNotice(t("The lantern flares up. +1000 Fishbones."));
  };
  return (
    <>
      <section
        className="burrow-scene"
        aria-label={t("The Burrow, your underground camp")}
      >
        <div className="scene-caption">
          <span className="eyebrow">{t("A fire worth coming home to")}</span>
          <h1>{t("The Burrow")}</h1>
          <p>{t("Pack light. Stay together.")}</p>
        </div>
        <div
          className="scene-party"
          aria-label={t("Selected expedition companions")}
        >
          {party.map((id) => (
            <div className="scene-companion" key={id}>
              <Sprite id={id} />
              <span>{CATS.find((cat) => cat.id === id)?.name}</span>
            </div>
          ))}
        </div>
        <div className="expedition-gate">
          <span className="eyebrow">
            {t("EXPEDITION 0{n}", {
              n: OFFERED_EXPEDITIONS.findIndex((e) => e.id === expedition) + 1,
            })}
          </span>
          <h2>{t(expeditionById(expedition).name)}</h2>
          <p>{t("3 chambers · 1 crown")}</p>
          <ExpeditionPick
            progress={progress}
            value={expedition}
            onPick={onExpedition}
          />
          <DifficultyPick
            progress={progress}
            value={difficulty}
            onPick={onDifficulty}
          />
          <button
            className="primary"
            disabled={party.length !== 3 || entering}
            onClick={onEnter}
          >
            {t("Enter the dungeon →")}
          </button>
          <span className="gate-note">
            {party.length === 3
              ? t("Your party is ready.")
              : t(
                  party.length === 2
                    ? "Choose 1 more companion."
                    : "Choose {n} more companions.",
                  { n: 3 - party.length },
                )}
          </span>
        </div>
        <div className="camp-decor" aria-hidden="true">
          {progress.decorationsOn.map((id) => (
            <span key={id} className={`decor decor-${id}`} />
          ))}
        </div>
        <div className="lamp-hotspot" aria-hidden="true" onClick={clickLamp} />
        <div className="scene-coordinate" aria-hidden="true">
          {t("SAFE HAVEN · NO ENEMIES DETECTED")}
        </div>
      </section>
      <div className="camp-desk">
        <section className="roster-dock" aria-labelledby="companions-heading">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{t("Prepare your expedition")}</span>
              <h2 id="companions-heading">{t("The company")}</h2>
            </div>
            <span className="party-count">
              {party.length}
              <span> {t("/ 3 READY")}</span>
            </span>
          </div>
          <div className="roster">
            {CATS.map((cat) => (
              <CatCard
                key={cat.id}
                cat={cat}
                progress={progress}
                party={party}
                onChoose={onChoose}
                onStore={onStore}
              />
            ))}
          </div>
          <SkillPool
            progress={progress}
            onStore={onStore}
            onNotice={onNotice}
          />
          <CampShop progress={progress} onStore={onStore} onNotice={onNotice} />
          <CampAchievements
            progress={progress}
            onStore={onStore}
            onNotice={onNotice}
          />
        </section>
        <aside className="camp-upgrades">
          <span className="eyebrow">{t("At the hearth")}</span>
          <h2>{t("Leave a light on.")}</h2>
          <div className="hearth-symbol" aria-hidden="true">
            ♜
          </div>
          <div className="camp-rule">
            {t("Banked Fishbones stay.")}
            <br />
            {t("Dungeon spoils must make it home.")}
          </div>
          <SaveFile progress={progress} onStore={onStore} onNotice={onNotice} />
        </aside>
      </div>
    </>
  );
}

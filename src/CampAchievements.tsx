import { useEffect, useState } from "react";
import {
  ACHIEVEMENTS,
  REWARD_NAME,
  claimAchievements,
  isEarned,
  progressOf,
  unlockMessage,
} from "./achievements";
import { CATS, toggleDecoration, type Progress } from "./game";
import { useT } from "./i18n";
import { loadRunLog } from "./storage";

/** The camp's Achievements: every goal with its progress, and the condition of the ones still locked. */
export function CampAchievements({
  progress,
  onStore,
  onNotice,
}: {
  progress: Progress;
  onStore: (next: Progress) => void;
  onNotice: (message: string) => void;
}) {
  const { t } = useT();
  const [runs] = useState(loadRunLog);
  // Opening the camp counts as seeing what was earned.
  useEffect(() => {
    const next = claimAchievements(progress, runs);
    if (next === progress) return;
    onStore(next);
    onNotice(unlockMessage(progress, next, t));
  }, [progress, runs, onStore, onNotice, t]);
  const rows = ACHIEVEMENTS.map((a) => {
    const done = progressOf(a, progress, runs);
    const cat = CATS.find((c) => c.id === a.catId);
    const params = cat ? { name: t(cat.name) } : undefined;
    return { a, done, earned: isEarned(a, progress, runs), params };
  });
  const earned = rows.filter((r) => r.earned).length;
  return (
    <section
      className="camp-achievements"
      aria-labelledby="achievements-heading"
    >
      <h3 id="achievements-heading">{t("Achievements")}</h3>
      <p className="muted">
        {t("{n} of {total} earned.", { n: earned, total: rows.length })}
      </p>
      <ul className="shop-list" aria-label={t("Achievements")}>
        {rows.map(({ a, done, earned: isEarned, params }) => (
          <li key={a.id}>
            <strong>{t(a.name, params)}</strong>
            <small>{t(a.description, params)}</small>
            {a.reward && (
              <small>
                {t("Reward: {item}", { item: t(REWARD_NAME[a.reward]) })}
              </small>
            )}
            {isEarned && a.reward && (
              <label>
                <input
                  type="checkbox"
                  checked={progress.decorationsOn.includes(a.reward)}
                  onChange={() =>
                    onStore(toggleDecoration(progress, a.reward!))
                  }
                />{" "}
                {t("Show in camp")}
              </label>
            )}
            {isEarned ? (
              <strong>{t("Earned")}</strong>
            ) : (
              <span>
                {done} / {a.goal}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

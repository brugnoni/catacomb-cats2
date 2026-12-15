import { useEffect, useState } from "react";
import { ACHIEVEMENTS, claimAchievements, progressOf } from "./achievements";
import { CATS, type Progress } from "./game";
import { useT } from "./i18n";
import { loadRunLog } from "./storage";

/** The camp's Achievements: every goal with its progress, and the condition of the ones still locked. */
export function CampAchievements({
  progress,
  onStore,
}: {
  progress: Progress;
  onStore: (next: Progress) => void;
}) {
  const { t } = useT();
  const [runs] = useState(loadRunLog);
  // Opening the camp counts as seeing what was earned.
  useEffect(() => {
    const next = claimAchievements(progress, runs);
    if (next !== progress) onStore(next);
  }, [progress, runs, onStore]);
  const rows = ACHIEVEMENTS.map((a) => {
    const done = progressOf(a, progress, runs);
    const cat = CATS.find((c) => c.id === a.catId);
    const params = cat ? { name: t(cat.name) } : undefined;
    return { a, done, earned: done >= a.goal, params };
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

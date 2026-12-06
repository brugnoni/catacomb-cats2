import { Sprite } from "./Sprite";
import { useT } from "./i18n";
import {
  buildCat,
  setSkin,
  SKINS,
  trinketIdle,
  type Cat,
  type Progress,
} from "./game";

/** One companion in the camp: party toggle, trinket and Skin. */
export function CatCard({
  cat,
  progress,
  party,
  onChoose,
  onStore,
}: {
  cat: Cat;
  progress: Progress;
  party: string[];
  onChoose: (catId: string) => void;
  onStore: (next: Progress) => void;
}) {
  const { t } = useT();
  const unit = buildCat(progress, cat.id);
  const worn = progress.equipment[cat.id];
  return (
    <article
      className={`cat-card ${party.includes(cat.id) ? "selected" : "reserve"}`}
      key={cat.id}
    >
      <div className="portrait-stage">
        <Sprite id={cat.id} />
        <span className="selected-badge">
          {party.includes(cat.id) ? `0${party.indexOf(cat.id) + 1}` : "—"}
        </span>
      </div>
      <div className="cat-info">
        <div className="cat-name-line">
          <h3>{cat.name}</h3>
        </div>
        <div className="role">{t(cat.role)}</div>
        <div className="stats">
          <span>
            {unit.maxHp} <small>{t("HP")}</small>
          </span>
          <span>
            {unit.initiative} <small>{t("INIT")}</small>
          </span>
        </div>
        <div className="card-actions">
          <button
            className={
              party.includes(cat.id) ? "party-toggle enrolled" : "party-toggle"
            }
            aria-pressed={party.includes(cat.id)}
            onClick={() => onChoose(cat.id)}
            disabled={!party.includes(cat.id) && party.length === 3}
          >
            {party.includes(cat.id)
              ? t("Remove from party")
              : t("Add to party")}
          </button>
          <div className="equipment-label trinket-worn" data-worn={cat.id}>
            <span>{t("TRINKET")}</span>
            <div className={worn ? "trinket-slot" : "trinket-slot empty"}>
              {worn ? (
                <strong>{t(worn)}</strong>
              ) : (
                <>
                  <strong>{t("Nothing equipped")}</strong>
                  <small>{t("Pick one in the Bag")}</small>
                </>
              )}
              {worn && trinketIdle(progress, cat.id, worn) && (
                <small>{t("No effect on {name}", { name: cat.name })}</small>
              )}
            </div>
          </div>
          <label className="equipment-label">
            <span>{t("SKIN")}</span>
            <select
              aria-label={t("Skin for {name}", { name: cat.name })}
              value={progress.skins[cat.id] ?? 0}
              onChange={(event) =>
                onStore(setSkin(progress, cat.id, Number(event.target.value)))
              }
            >
              <option value={0}>{t("Original look")}</option>
              {SKINS[cat.id]!.map((name, i) => (
                <option value={i + 1} key={name}>
                  {t(name)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </article>
  );
}

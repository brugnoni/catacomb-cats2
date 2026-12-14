import { focusOnShow } from "./BattleParts";
import { useT } from "./i18n";
import { BOONS, CATS, type Rarity, type Run } from "./game";

const rarityLabel = (rarity: Rarity, t: (key: string) => string) =>
  rarity === "common" ? t("Common") : rarity === "rare" ? t("Rare") : t("Epic");

/** One Boon: the skill it upgrades, its rarity and what it does. */
export function BoonText({ name }: { name: string }) {
  const { t } = useT();
  const boon = BOONS[name]!;
  const cat = CATS.find((c) => c.id === boon.companion)!;
  const skill = cat.abilities.find((a) => a.id === boon.skill)!;
  return (
    <>
      <strong>{t(name)}</strong>
      <small className={`rarity rarity-${boon.rarity}`}>
        {rarityLabel(boon.rarity, t)}
      </small>
      <small>{`${cat.name} · ${t(skill.name)}`}</small>
      <span>{t(boon.text)}</span>
    </>
  );
}

/** The offer after a won fight: one of three must be picked. */
export function BoonPick({
  run,
  onPick,
}: {
  run: Run;
  onPick: (name: string) => void;
}) {
  const { t } = useT();
  return (
    <section className="relic-pick" aria-labelledby="boon-heading">
      <h2 id="boon-heading" tabIndex={-1} ref={focusOnShow}>
        {t("Choose a Boon")}
      </h2>
      <p>{t("It upgrades a skill until this expedition ends.")}</p>
      <div
        className="relic-cards boon-cards"
        role="group"
        aria-labelledby="boon-heading"
      >
        {run.boonOffer.map((name) => (
          <button key={name} onClick={() => onPick(name)}>
            <BoonText name={name} />
          </button>
        ))}
      </div>
    </section>
  );
}

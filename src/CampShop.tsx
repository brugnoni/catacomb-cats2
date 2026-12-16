import { playSound } from "./audio";
import { useT } from "./i18n";
import { RelicText } from "./RelicPick";
import {
  GEAR,
  GEAR_UNLOCK_PRICE,
  DECORATION_PRICE,
  RELICS,
  RELIC_UNLOCK_PRICE,
  SKINS,
  CATS,
  skinKey,
  toggleDecoration,
  type Decoration,
  SERVICE_PRICE,
  SKIN_PRICE,
  ownedCommonGear,
  priceOf,
  setSatchelGear,
  spendFishbones,
  type Progress,
  type Purchase,
} from "./game";
import { gearSuitsText, itemBonusText } from "./uiText";

/** English names of the camp decorations (translated at the point of use). */
export const DECOR_NAME: Record<Decoration, string> = {
  cushion: "Cushion",
  lanterns: "Lantern string",
  banner: "Fish banner",
  plant: "Potted plant",
  rug: "Rug",
  window: "Window",
};

/** The camp shop: what Fishbones unlock beyond skills. Everything locked is listed with its price. */
export function CampShop({
  progress,
  onStore,
  onNotice,
}: {
  progress: Progress;
  onStore: (next: Progress) => void;
  onNotice: (message: string) => void;
}) {
  const { t } = useT();
  const buy = (purchase: Purchase, name: string) => {
    const next = spendFishbones(progress, purchase);
    if (next === progress) return;
    playSound("buy");
    onStore(next);
    onNotice(t("{item} unlocked.", { item: name }));
  };
  const button = (purchase: Purchase, name: string) => {
    const price = priceOf(progress, purchase)!;
    const missing = price - progress.fishbones;
    const id = `shop-need-${purchase.kind}-${purchase.id.replace(/\W/g, "-")}`;
    return (
      <>
        <button
          disabled={missing > 0}
          aria-describedby={missing > 0 ? id : undefined}
          aria-label={t("Buy {skill} for {n} Fishbones", {
            skill: name,
            n: price,
          })}
          onClick={() => buy(purchase, name)}
        >
          {t("Buy for {n} Fishbones", { n: price })}
        </button>
        {missing > 0 && (
          <small id={id}>
            {t("{n} more Fishbones needed", { n: missing })}
          </small>
        )}
      </>
    );
  };
  const decorations = Object.keys(DECORATION_PRICE) as Decoration[];
  const decorName = (id: string) => t(DECOR_NAME[id as Decoration]);
  const lockedGear = Object.keys(GEAR).filter((id) => !GEAR[id]!.starter);
  const lockedRelics = Object.keys(RELICS).filter((n) => RELICS[n]!.locked);
  const owns = (service: "fortune" | "satchel") =>
    progress.services.includes(service);
  return (
    <section className="camp-shop" aria-labelledby="camp-shop-heading">
      <h3 id="camp-shop-heading">{t("Camp shop")}</h3>
      <p className="muted">
        {t("Unlocks add to the loot pools. {n} Fishbones banked.", {
          n: progress.fishbones,
        })}
      </p>
      <h4>{t("Gear")}</h4>
      <ul className="shop-list" aria-label={t("Gear unlocks")}>
        {lockedGear.map((id) => {
          const own = progress.unlockedGear.includes(id);
          return (
            <li key={id}>
              <strong>{t(id)}</strong>
              <small>
                {
                  { common: t("Common"), rare: t("Rare"), mythic: t("Mythic") }[
                    GEAR[id]!.rarity
                  ]
                }
              </small>
              <small>{itemBonusText(id, t)}</small>
              <small>{gearSuitsText(id, t)}</small>
              {own ? (
                <strong>{t("Unlocked")}</strong>
              ) : (
                <>
                  <span>
                    {t("Locked · {n} Fishbones", {
                      n: GEAR_UNLOCK_PRICE[GEAR[id]!.rarity],
                    })}
                  </span>
                  {button({ kind: "gear", id }, t(id))}
                </>
              )}
            </li>
          );
        })}
      </ul>
      <h4>{t("Relics")}</h4>
      <ul className="shop-list" aria-label={t("Relic unlocks")}>
        {lockedRelics.map((name) => {
          const own = progress.unlockedRelics.includes(name);
          return (
            <li key={name}>
              <RelicText name={name} />
              {own ? (
                <strong>{t("Unlocked")}</strong>
              ) : (
                <>
                  <span>
                    {t("Locked · {n} Fishbones", { n: RELIC_UNLOCK_PRICE })}
                  </span>
                  {button({ kind: "relic", id: name }, t(name))}
                </>
              )}
            </li>
          );
        })}
      </ul>
      <h4>{t("Skins")}</h4>
      <ul className="shop-list" aria-label={t("Skin unlocks")}>
        {CATS.flatMap((cat) =>
          SKINS[cat.id]!.map((name, i) => {
            const key = skinKey(cat.id, i + 1);
            const label = t("{skin}, {name}", {
              skin: t(name),
              name: cat.name,
            });
            return (
              <li key={key}>
                <strong>{label}</strong>
                {progress.unlockedSkins.includes(key) ? (
                  <strong>{t("Unlocked")}</strong>
                ) : (
                  <>
                    <span>
                      {t("Locked · {n} Fishbones", { n: SKIN_PRICE })}
                    </span>
                    {button({ kind: "skin", id: key }, label)}
                  </>
                )}
              </li>
            );
          }),
        )}
      </ul>
      <h4>{t("Camp decorations")}</h4>
      <ul className="shop-list" aria-label={t("Camp decorations")}>
        {decorations.map((id) => (
          <li key={id}>
            <strong>{decorName(id)}</strong>
            {progress.decorations.includes(id) ? (
              <label>
                <input
                  type="checkbox"
                  checked={progress.decorationsOn.includes(id)}
                  onChange={() => onStore(toggleDecoration(progress, id))}
                />{" "}
                {t("Show in camp")}
              </label>
            ) : (
              <>
                <span>
                  {t("Locked · {n} Fishbones", { n: DECORATION_PRICE[id] })}
                </span>
                {button({ kind: "decoration", id }, decorName(id))}
              </>
            )}
          </li>
        ))}
      </ul>
      <h4>{t("Services")}</h4>
      <ul className="shop-list" aria-label={t("Camp services")}>
        <li>
          <strong>{t("Fortune reading")}</strong>
          <span>{t("Once per Run, offer the starting Relics again.")}</span>
          {owns("fortune") ? (
            <strong>{t("Unlocked")}</strong>
          ) : (
            <>
              <span>
                {t("Locked · {n} Fishbones", { n: SERVICE_PRICE.fortune })}
              </span>
              {button({ kind: "service", id: "fortune" }, t("Fortune reading"))}
            </>
          )}
        </li>
        <li>
          <strong>{t("Packed satchel")}</strong>
          <span>
            {t("Start each Run with one owned Common Gear of your choice.")}
          </span>
          {owns("satchel") ? (
            <>
              <strong>{t("Unlocked")}</strong>
              <label>
                {t("Gear in the satchel")}
                <select
                  value={progress.satchelGear ?? ""}
                  onChange={(e) =>
                    onStore(setSatchelGear(progress, e.target.value))
                  }
                >
                  <option value="">{t("None")}</option>
                  {ownedCommonGear(progress).map((id) => (
                    <option key={id} value={id}>
                      {t(id)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <span>
                {t("Locked · {n} Fishbones", { n: SERVICE_PRICE.satchel })}
              </span>
              {button({ kind: "service", id: "satchel" }, t("Packed satchel"))}
            </>
          )}
        </li>
      </ul>
    </section>
  );
}

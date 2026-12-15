import { BoonText } from "./BoonPick";
import { focusOnShow } from "./BattleParts";
import { GearPanel } from "./GearPanel";
import { RelicText } from "./RelicPick";
import { useT } from "./i18n";
import {
  GEAR,
  VENDOR_HEAL_PERCENT,
  rerollPrice,
  type Run,
  type VendorItem,
} from "./game";
import { gearSuitsText, itemBonusText } from "./uiText";

/** A Vendor: every price is shown before paying; Gear bought can be worn right here. */
export function VendorPick({
  run,
  onBuy,
  onReroll,
  onEquip,
  onUnequip,
  onContinue,
  onLeave,
}: {
  run: Run;
  onBuy: (index: number) => void;
  onReroll: () => void;
  onEquip: (catId: string, gearId: string, slot: number) => void;
  onUnequip: (catId: string, slot: number) => void;
  onContinue: () => void;
  onLeave: () => void;
}) {
  const { t } = useT();
  const shop = run.shop!;
  const reroll = rerollPrice(shop);
  const hurt = run.party.some((c) => c.hp > 0 && c.hp < c.maxHp);
  const body = (item: VendorItem) =>
    item.kind === "gear" ? (
      <>
        <strong>{t(item.id)}</strong>
        <small>
          {GEAR[item.id]!.rarity === "common"
            ? t("Common")
            : GEAR[item.id]!.rarity === "rare"
              ? t("Rare")
              : t("Mythic")}
        </small>
        <span>{itemBonusText(item.id, t)}</span>
        <small>{gearSuitsText(item.id, t)}</small>
      </>
    ) : item.kind === "relic" ? (
      <RelicText name={item.id} />
    ) : item.kind === "boon" ? (
      <BoonText name={item.id} />
    ) : (
      <>
        <strong>{t("Warm meal")}</strong>
        <span>
          {t("Every living Companion heals {n}% of max HP.", {
            n: VENDOR_HEAL_PERCENT,
          })}
        </span>
      </>
    );
  return (
    <section className="relic-pick vendor" aria-labelledby="vendor-heading">
      <h2 id="vendor-heading" tabIndex={-1} ref={focusOnShow}>
        {t("Vendor")}
      </h2>
      <p>
        {t(
          "A peddler cat unrolls a blanket of curios. No selling; only buying.",
        )}
      </p>
      <p className="run-gold" role="status">
        {t("Gold: {gold}", { gold: run.gold })}
      </p>
      <ul className="vendor-stock" aria-label={t("Stock")}>
        {shop.items.map((item, index) => {
          const reason = item.sold
            ? t("Sold")
            : item.kind === "heal" && !hurt
              ? t("Nobody is hurt")
              : run.gold < item.price
                ? t("Not enough gold")
                : "";
          return (
            <li key={item.slot}>
              <button
                className="vendor-item"
                disabled={!!reason}
                onClick={() => onBuy(index)}
                aria-label={t("Buy {name} for {price} gold", {
                  name: item.kind === "heal" ? t("Warm meal") : t(item.id),
                  price: item.price,
                })}
              >
                {body(item)}
                <span className="vendor-price">
                  {reason || t("{price} gold", { price: item.price })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        onClick={onReroll}
        disabled={run.gold < reroll}
        aria-label={t("Reroll the stock for {price} gold", { price: reroll })}
      >
        {t("Reroll stock · {price} gold", { price: reroll })}
      </button>
      <GearPanel run={run} onEquip={onEquip} onUnequip={onUnequip} />
      <button onClick={onContinue}>{t("Leave the Vendor")}</button>
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
    </section>
  );
}

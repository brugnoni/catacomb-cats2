import { focusOnShow } from "./BattleParts";
import { GearPanel } from "./GearPanel";
import { useT } from "./i18n";
import { roomEnemies, routeKind, type MapNode, type Run } from "./game";

const ICONS = {
  elite: "☠",
  treasure: "◆",
  campfire: "♨",
  event: "✦",
  vendor: "⚖",
} as const;
const kindName = (node: MapNode) =>
  node.kind === "elite"
    ? "Elite"
    : node.stop === "campfire"
      ? "Campfire"
      : node.stop === "event"
        ? "Event"
        : node.stop === "vendor"
          ? "Vendor"
          : "Treasure";

/** The Run map: every step from the start, with the current one open for a choice. */
export function MapPick({
  run,
  onPick,
  onEquip,
  onUnequip,
  onLeave,
  only,
}: {
  run: Run;
  onPick: (index: number) => void;
  onEquip: (catId: string, gearId: string, slot: number) => void;
  onUnequip: (catId: string, slot: number) => void;
  onLeave: () => void;
  /** The tutorial's guided map allows this node only. */
  only?: number;
}) {
  const { t } = useT();
  const team = (elite: boolean) =>
    roomEnemies(run.room, run.expedition, elite, run.difficulty)
      .map((e) => t(e.name))
      .join(", ");
  const describe = (node: MapNode) =>
    node.kind === "elite"
      ? t(
          "A dangerous enemy leads the fight: {names}. Win to pick a Boon and then a Relic.",
          {
            names: team(true),
          },
        )
      : node.stop === "event"
        ? t(
            "A strange scene first: an Event with a choice to make, then a normal fight: {names}.",
            { names: team(false) },
          )
        : node.stop === "vendor"
          ? t(
              "A Vendor first: spend your gold on Gear, a Relic, a Boon or a heal, then a normal fight: {names}.",
              { names: team(false) },
            )
          : node.stop === "campfire"
            ? t(
                "A campfire first: Rest to heal, or Study for a new Boon, then a normal fight: {names}.",
                { names: team(false) },
              )
            : t(
                "A treasure first: pick 1 of 3 Relics, then a normal fight: {names}.",
                {
                  names: team(false),
                },
              );
  return (
    <section className="relic-pick run-map" aria-labelledby="map-heading">
      <h2 id="map-heading" tabIndex={-1} ref={focusOnShow}>
        {t("Run map")}
      </h2>
      <p>
        {t("Choose your route for step {n} of {total}.", {
          n: run.room + 1,
          total: run.map.length + 1,
        })}
      </p>
      <p className="run-gold">{t("Gold: {gold}", { gold: run.gold })}</p>
      <ol className="map-steps" aria-label={t("Run map")}>
        {run.map.map((step, index) => {
          const taken = run.route[index];
          const current = index === run.room;
          return (
            <li
              key={index}
              className={`map-step ${current ? "current" : index < run.room ? "past" : "ahead"}`}
              aria-current={current ? "step" : undefined}
            >
              <h3>{t("Step {n}", { n: index + 1 })}</h3>
              <div className="map-cards">
                {step.nodes.map((node, i) => {
                  const label = `${ICONS[routeKind(node)]} ${t(kindName(node))}`;
                  if (current)
                    return (
                      <button
                        key={i}
                        onClick={() => onPick(i)}
                        disabled={only !== undefined && only !== i}
                      >
                        <strong>{label}</strong>
                        <span>{describe(node)}</span>
                      </button>
                    );
                  const chosen = taken === routeKind(node);
                  return (
                    <div
                      key={i}
                      className={`map-node${chosen ? " chosen" : ""}`}
                    >
                      <strong>{label}</strong>
                      <span>
                        {chosen
                          ? t("You took this node.")
                          : index < run.room
                            ? t("Not taken.")
                            : t("Ahead.")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
        <li className="map-step ahead">
          <h3>{t("Step {n}", { n: run.map.length + 1 })}</h3>
          <div className="map-node">
            <strong>♛ {t("Boss")}</strong>
            <span>{t("The last fight of the expedition.")}</span>
          </div>
        </li>
      </ol>
      <GearPanel run={run} onEquip={onEquip} onUnequip={onUnequip} />
      <button className="quiet" onClick={onLeave}>
        {t("Retreat to lobby")}
      </button>
    </section>
  );
}

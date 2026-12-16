import { useState } from "react";
import { loadAudio, playSound, saveAudio, setAudio } from "./audio";
import { useT } from "./i18n";

/** The top-bar sound button and its panel: effects volume, music volume and mute. */
export function SoundPanel() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(loadAudio);
  const change = (patch: Partial<typeof settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setAudio(next);
    saveAudio(next);
  };
  const percent = (x: number) => Math.round(x * 100);
  return (
    <div className="sound">
      <button
        className="faq-nav quiet"
        aria-expanded={open}
        aria-controls="sound-panel"
        onClick={() => setOpen(!open)}
      >
        {settings.muted ? t("Sound off") : t("Sound")}
      </button>
      {open && (
        <div
          className="sound-panel"
          id="sound-panel"
          role="group"
          aria-label={t("Sound settings")}
        >
          <label>
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(event) => change({ muted: event.target.checked })}
            />{" "}
            {t("Mute all")}
          </label>
          <label>
            {t("Effects volume")}
            <input
              type="range"
              min={0}
              max={100}
              value={percent(settings.effects)}
              aria-valuetext={`${percent(settings.effects)}%`}
              onChange={(event) =>
                change({ effects: Number(event.target.value) / 100 })
              }
              onPointerUp={() => playSound("hit")}
            />
            <span aria-hidden="true">{percent(settings.effects)}%</span>
          </label>
          <label>
            {t("Music volume")}
            <input
              type="range"
              min={0}
              max={100}
              value={percent(settings.music)}
              aria-valuetext={`${percent(settings.music)}%`}
              onChange={(event) =>
                change({ music: Number(event.target.value) / 100 })
              }
            />
            <span aria-hidden="true">{percent(settings.music)}%</span>
          </label>
        </div>
      )}
    </div>
  );
}

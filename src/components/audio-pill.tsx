"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Repeat, Turtle } from "lucide-react";
import { stopOthersAndRegister, clearIfCurrent } from "@/lib/single-active-audio";
import { useT } from "@/lib/i18n/context";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
// backgroundOrigin: "border-box" — без цього background-shorthand вище
// скидає origin на дефолтний padding-box, тож градієнт рахує свій розмір
// БЕЗ 1px рамки (.audio-player-compact, globals.css) і повторюється
// (repeat, дефолт) у смужку рамки — звідси видимий шов/обрізаний кінець
// з моменту, як та рамка стала прозорою (раніше суцільний золотий колір
// рамки просто ховав цю смужку). border-box змушує градієнт рахуватись
// на весь елемент разом із рамкою — жодного повтору, жодного шва.
const CARD_GRADIENT = {
  background: "linear-gradient(135deg, var(--gradient-indigo-from, #2b2a52), var(--gradient-indigo-to, #4f46e5))",
  backgroundOrigin: "border-box" as const,
};
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#2b2a52]";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Власний трикутник Play замість lucide Play + .play-icon-offset
// (transform: translateX, globals.css): той CSS-хак зсував bbox-
// центрований символ лучайда вправо, щоб компенсувати візуально-зсунутий
// вліво центроїд трикутника — але в двох місцях AudioPill це давало
// ПЕРЕкомпенсацію (трикутник сідав правіше центру кнопки). Цей шлях —
// вершини (7.33,3)/(7.33,21)/(21.33,12) підібрані так, щоб центроїд (не
// bounding box) збігався з центром viewBox 24×24 (x=12,y=12) — той самий
// видимий розмір (14×18) і fill+stroke (округлі кути), що в lucide Play,
// лише без CSS-зсуву.
function PlayIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.33 3 V21 L21.33 12 Z" />
    </svg>
  );
}

// Спільний плеєр-пілюля (індиго-градієнт, кругла play-кнопка з кільцем
// прогресу, "повільно"/повтор/швидкість) — раніше був приватним для
// phonetics.tsx (PhoneticsAudioPlayer), тепер єдиний компонент і для картки
// фонетики, і для аудіо в картках інших вправ (flip_cards, crossword),
// замість нативного <audio controls>. compact=true — щільніше пакування
// для вузьких карток (grid_drop/flip_cards-плитка): без тексту "Повільно"
// і без таймера, кнопки-іконки без текстового лейбла, менші відступи/gap —
// та сама картка-пілюля, play-кнопка лишається 44px.
export function AudioPill({
  src,
  compact = false,
  className = "",
  mobileBridge = false,
  bridgeClassName = "",
}: {
  src: string;
  compact?: boolean;
  className?: string;
  // Мобільний "місток" (<640px) — одна кругла play/pause-кнопка замість
  // повної пілюлі, що наповзає на нижній край картинки (flip_cards.tsx).
  // Опційне: лише картки, що явно просять його, решта AudioPill-викликів
  // (phonetics, crossword) лишаються на повній пілюлі на всіх ширинах.
  mobileBridge?: boolean;
  // margin-top/-bottom для half-overlap/4px-зазору — рахує викликач (лише
  // він знає gap свого флекс-контейнера), додається до .audio-bridge-slot.
  bridgeClassName?: string;
}) {
  const { t } = useT();
  const audioRef = useRef<HTMLAudioElement>(null);
  const speedWrapRef = useRef<HTMLDivElement>(null);
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  // null — метадані ще не завантажені: час показує "0:00".
  const [duration, setDuration] = useState<number | null>(null);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) clearIfCurrent(audio);
    };
  }, []);

  // Слухач додається лише коли меню відкрите (і знімається при закритті/
  // unmount) — так клік по кнопці іншого плеєра просто відкриває його
  // власне меню, а це закривається через pointerdown поза собою.
  useEffect(() => {
    if (!speedOpen) return;
    function handlePointerDown(e: globalThis.PointerEvent) {
      if (speedWrapRef.current && !speedWrapRef.current.contains(e.target as Node)) {
        setSpeedOpen(false);
      }
    }
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        setSpeedOpen(false);
        speedButtonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [speedOpen]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      stopOthersAndRegister(audio);
      void audio.play();
    } else {
      audio.pause();
    }
  }

  function setRate(rate: number) {
    setSpeed(rate);
    setSpeedOpen(false);
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }

  // Toggle "Повільно" — лише зручний ярлик для 0.75×: окремого стану нема,
  // активність виводиться напряму з speed, тож вибір 0.75× у меню швидкості
  // вмикає toggle, а вибір будь-якого іншого значення — вимикає його.
  function toggleSlow() {
    setRate(speed === 0.75 ? 1 : 0.75);
  }

  // Плеєр сидить усередині клікабельних карток (flip_cards-плитка,
  // кросворд-підказка) — клік/тап/клавіша на самому плеєрі не мають
  // доходити до картки (перевернути/обрати слово).
  const guardProps = {
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(),
  };

  if (loadError) {
    return (
      <div
        {...guardProps}
        draggable={false}
        title={t("audio.loadError")}
        className={`flex w-full min-w-0 max-w-full items-center rounded-full opacity-60 ${
          compact ? "px-3 py-2" : "px-3.5 py-2.5"
        } ${className}`}
        style={CARD_GRADIENT}
      >
        <p className="truncate text-xs text-[#d6d3ff]">{t("audio.loadError")}</p>
      </div>
    );
  }

  const metadataLoaded = duration !== null && Number.isFinite(duration);
  const progressPct =
    metadataLoaded && duration! > 0 ? Math.min(100, Math.max(0, (currentTime / duration!) * 100)) : 0;

  return (
    <>
    <div
      {...guardProps}
      draggable={false}
      className={`@container flex w-full min-w-0 max-w-full items-center rounded-full ${
        compact ? "gap-1 p-[4px_8px_4px_4px]" : "gap-2.5 p-[6px_14px_6px_6px]"
      } ${mobileBridge ? "max-[639px]:hidden" : ""} ${className}`}
      style={CARD_GRADIENT}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        loop={loop}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          // loop=true не породжує подію ended (аудіо само зациклюється) —
          // це лише для випадку "повтор вимкнено": кільце/час повертаються
          // на початок замість зависання на останньому кадрі.
          setPlaying(false);
          setCurrentTime(0);
          if (audioRef.current) audioRef.current.currentTime = 0;
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onError={() => setLoadError(true)}
        className="hidden"
      />

      {/* кільце-play: клік будь-де в межах 44px (не лише по білому кругу) перемикає відтворення.
          НЕ disabled до завантаження метаданих (на відміну від попередньої версії) — на iOS/
          Safari <audio preload="metadata"> не починає вантажити метадані без жесту користувача,
          тож disabled={!metadataLoaded} створював дедлок: кнопка чекає метадані, а метадані
          чекають кліку по кнопці. audio.play() сам ініціює завантаження при першому кліку (та
          самому принцип, що великий AudioPlayer, де такого disabled нема і нема). */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? t("audio.pause") : t("audio.play")}
        aria-pressed={playing}
        className={`audio-pill-play flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${FOCUS_RING}`}
      >
        {playing ? <Pause size={14} fill="currentColor" /> : <PlayIcon size={14} />}
      </button>

      <button
        type="button"
        onClick={toggleSlow}
        aria-pressed={speed === 0.75}
        aria-label={t("audio.slow")}
        className={`flex shrink-0 items-center gap-1 rounded-full border border-white/35 font-heading text-[13px] font-bold ${FOCUS_RING} ${
          compact ? "h-8 w-8 justify-center" : "px-3 py-[5px]"
        } ${speed === 0.75 ? "bg-white text-[#4f46e5]" : "bg-transparent text-white"}`}
      >
        <Turtle size={14} />
        {!compact && <span className="@max-[340px]:hidden">{t("audio.slow")}</span>}
      </button>

      {!compact && (
        <span className="@max-[340px]:hidden shrink-0 whitespace-nowrap font-heading text-[13px] font-semibold tabular-nums text-[#d6d3ff]">
          {metadataLoaded ? formatTime(currentTime) : "0:00"} / {metadataLoaded ? formatTime(duration!) : "0:00"}
        </span>
      )}

      <div className={`ml-auto flex shrink-0 items-center ${compact ? "gap-1" : "gap-1.5"}`}>
        <button
          type="button"
          onClick={() => setLoop((v) => !v)}
          aria-label={t("audio.repeat")}
          aria-pressed={loop}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${FOCUS_RING} ${
            loop ? "bg-white text-[#4f46e5]" : "bg-white/[0.16] text-white"
          }`}
        >
          <Repeat size={15} />
        </button>

        <div ref={speedWrapRef} className="relative shrink-0">
          <button
            ref={speedButtonRef}
            type="button"
            onClick={() => setSpeedOpen((v) => !v)}
            aria-label={t("audio.speed", { speed })}
            aria-haspopup="menu"
            aria-expanded={speedOpen}
            className={`rounded-full border border-white/35 bg-transparent text-[13px] font-semibold text-white ${FOCUS_RING} ${
              compact ? "px-1.5 py-0.5" : "px-2 py-0.5"
            }`}
          >
            {speed}× ▾
          </button>
          {speedOpen && (
            <div
              role="menu"
              className="absolute bottom-full right-0 z-10 mb-1 flex flex-col rounded-xl border border-[#e6e4ee] bg-white py-1 shadow-md"
            >
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="menuitemradio"
                  aria-checked={s === speed}
                  onClick={() => setRate(s)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1 text-left text-xs ${
                    s === speed ? "bg-[#ecebfd] font-semibold text-brand" : "text-neutral-600 hover:bg-neutral-50"
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    {mobileBridge && (
      <div className={`audio-bridge-slot ${playing ? "audio-bridge-slot--playing" : ""} ${bridgeClassName}`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          aria-label={playing ? t("audio.pause") : t("audio.play")}
          aria-pressed={playing}
          style={{ "--audio-bridge-progress": progressPct } as React.CSSProperties}
          className={`audio-bridge-btn ${FOCUS_RING}`}
        >
          {playing ? <Pause size={15} fill="currentColor" /> : <PlayIcon size={15} />}
        </button>
      </div>
    )}
    </>
  );
}

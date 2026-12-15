"use client";

import { useMemo, useState } from "react";
import { Import, X } from "lucide-react";
import { PART_OF_SPEECH_ORDER, PART_OF_SPEECH_LABELS_UK, normalizePartOfSpeech, type PartOfSpeech } from "@/lib/vocab-categories";
import {
  vocabMatchKey,
  collectExistingVocabKeys,
  mergeVocabIntoDialogue,
  type SourceSceneVocab,
  type VocabPick,
} from "@/lib/vocab-picker";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS } from "../../gold-field-styles";
import { SAVE_PILL_CLASS } from "../../save-pill-style";
import { INDIGO_CHIP_CLASS, DASHED_GOLD_TILE_CLASS, VOCAB_CARD_INPUT_CLASS, TAG_MIN_WIDTH_CLASS } from "./scene-edit-styles";
import { useDialogueState } from "./dialogue-state";
import { loadOtherScenesVocab } from "./vocab-picker-actions";
import { Z_MODAL } from "@/lib/z-layers";

// Згортання діакритики для пошуку — "accent and case insensitive", окремо
// від vocabMatchKey (той лише складає ключ "те саме слово", не шукає
// підрядок): é/è/ê тут навмисно зводяться до e (на відміну від
// normalizeWordForMatch, vocab-match.ts, де діакритика лишається
// значущою — там інший сенс, порівняння СЛІВ, не пошук підрядка).
function foldForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

type FilterValue = "all" | PartOfSpeech | "not_added";

// Претензія на ключ слова — яка саме сцена (чи "manual" для вручну
// доданих) першою позначила цей ключ вибраним; інші рядки з тим самим
// ключем з ІНШИХ сцен бачать себе "заблокованими іншим вибором", а не
// просто неактивними.
type Claim = { ownerId: string; pick: VocabPick };

export function VocabPickerDialog({ productId, sceneId }: { productId: string; sceneId: string }) {
  const { lines, setLines } = useDialogueState();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scenes, setScenes] = useState<SourceSceneVocab[] | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterValue>("all");
  const [selected, setSelected] = useState<Map<string, Claim>>(new Map());
  const [manualPicks, setManualPicks] = useState<VocabPick[]>([]);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualWord, setManualWord] = useState("");
  const [manualTranslation, setManualTranslation] = useState("");
  const [manualPos, setManualPos] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  // existingKeys — живий, рахується з ПОТОЧНОГО lines-стану (не знімок на
  // момент відкриття) — якщо вчителька додала слово вручну в "Скрипті",
  // поки діалог відкритий, воно одразу стає "вже додано" тут теж.
  const existingKeys = useMemo(() => collectExistingVocabKeys(lines), [lines]);

  function resetSelection() {
    setSearch("");
    setFilter("all");
    setSelected(new Map());
    setManualPicks([]);
    setShowManualForm(false);
    setManualWord("");
    setManualTranslation("");
    setManualPos("");
  }

  async function handleOpen() {
    setOpen(true);
    setMessage(null);
    if (scenes === null) {
      setLoading(true);
      setLoadError(null);
      const result = await loadOtherScenesVocab(productId, sceneId);
      setLoading(false);
      if (!result.ok) {
        setLoadError(result.error);
        return;
      }
      setScenes(result.scenes);
    }
  }

  function handleClose() {
    setOpen(false);
    resetSelection();
  }

  function toggleRow(ownerId: string, item: VocabPick) {
    const key = vocabMatchKey(item.word);
    setSelected((prev) => {
      const next = new Map(prev);
      const claim = next.get(key);
      if (claim && claim.ownerId === ownerId) {
        next.delete(key);
      } else if (!claim) {
        next.set(key, { ownerId, pick: item });
      }
      return next;
    });
  }

  function toggleGroupAll(scene: SourceSceneVocab, visibleItems: VocabPick[]) {
    const eligible = visibleItems.filter((item) => !existingKeys.has(vocabMatchKey(item.word)));
    const allSelected =
      eligible.length > 0 &&
      eligible.every((item) => selected.get(vocabMatchKey(item.word))?.ownerId === scene.sceneId);

    setSelected((prev) => {
      const next = new Map(prev);
      for (const item of eligible) {
        const key = vocabMatchKey(item.word);
        const claim = next.get(key);
        if (allSelected) {
          if (claim?.ownerId === scene.sceneId) next.delete(key);
        } else if (!claim) {
          next.set(key, { ownerId: scene.sceneId, pick: item });
        }
      }
      return next;
    });
  }

  function addManualWord() {
    if (!manualWord.trim()) return;
    setManualPicks((prev) => [
      ...prev,
      { word: manualWord.trim(), translation: manualTranslation.trim(), partOfSpeech: manualPos || null },
    ]);
    setManualWord("");
    setManualTranslation("");
    setManualPos("");
  }

  function removeManualPick(index: number) {
    setManualPicks((prev) => prev.filter((_, i) => i !== index));
  }

  function clearSelection() {
    setSelected(new Map());
    setManualPicks([]);
  }

  function applyPicks() {
    const picks: VocabPick[] = [...manualPicks, ...[...selected.values()].map((c) => c.pick)];
    if (picks.length === 0) return;
    // Чисто клієнтський мердж у СПІЛЬНИЙ lines-стан (той самий, що
    // DialogueEditor/VocabTable, useDialogueState) — свідомо БЕЗ окремого
    // серверного запису: vocabContent (page.tsx) і так документує, що
    // "Вокабуляр" зберігається РАЗОМ зі "Скрипт", без другого незалежного
    // знімка dialogue, який міг би тихо перезаписати перший. Тут та сама
    // логіка — "Зберегти скрипт і вокабуляр" персистить це разом із усім
    // іншим, без ризику перезапису/застарілого стану.
    const { lines: nextLines, addedCount } = mergeVocabIntoDialogue(lines, picks, () => ({}));
    setLines(nextLines);
    setMessage(
      addedCount > 0
        ? `Додано ${addedCount} ${pluralizeWords(addedCount)} до лексики сцени. Не забудьте зберегти скрипт.`
        : "Усі обрані слова вже є в лексиці цієї сцени."
    );
    setOpen(false);
    resetSelection();
  }

  const totalRows = scenes?.reduce((n, s) => n + s.items.length, 0) ?? 0;
  const alreadyAddedCount =
    scenes?.reduce((n, s) => n + s.items.filter((item) => existingKeys.has(vocabMatchKey(item.word))).length, 0) ?? 0;
  const selectedCount = selected.size + manualPicks.length;

  const presentPos = useMemo(() => {
    const set = new Set<PartOfSpeech>();
    for (const s of scenes ?? []) {
      for (const item of s.items) {
        const pos = normalizePartOfSpeech(item.partOfSpeech);
        if (pos) set.add(pos);
      }
    }
    return PART_OF_SPEECH_ORDER.filter((p) => set.has(p));
  }, [scenes]);

  function matchesFilter(item: VocabPick, key: string): boolean {
    if (filter === "all") return true;
    if (filter === "not_added") return !existingKeys.has(key);
    return normalizePartOfSpeech(item.partOfSpeech) === filter;
  }

  function matchesSearch(item: VocabPick): boolean {
    if (!search.trim()) return true;
    const needle = foldForSearch(search.trim());
    return foldForSearch(item.word).includes(needle) || foldForSearch(item.translation).includes(needle);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center gap-1.5 self-start ${INDIGO_CHIP_CLASS}`}
      >
        <Import size={15} aria-hidden="true" />
        Додати слова з інших сцен
      </button>

      {message && <p className={FIELD_HELPER_CLASS}>{message}</p>}

      {open && (
        <div
          className={`fixed inset-0 ${Z_MODAL} flex items-center justify-center bg-black/50 p-4`}
          onClick={handleClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Додати слова з інших сцен"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-[860px] flex-col overflow-clip rounded-[20px] bg-white"
          >
            <div className="flex shrink-0 flex-col gap-2 p-[18px_20px_14px]">
              <p className={FIELD_LABEL_CLASS}>Додати слова з інших сцен</p>
              <p className={`${FIELD_HELPER_CLASS} !mt-0`}>
                Оберіть слова й вирази, які потрібні для повторення. Вони скопіюються в лексику цієї сцени.
              </p>

              <div className="mt-2 flex flex-col gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Пошук за словом або перекладом"
                  className={`h-10 w-full rounded-[10px] border border-[#DDD9EE] bg-white px-[12px] text-[14px] focus:outline-none focus:border-[#C9A24A]`}
                />
                <div className="flex flex-wrap gap-1.5">
                  <ChipButton active={filter === "all"} onClick={() => setFilter("all")}>
                    Усі сцени
                  </ChipButton>
                  {presentPos.map((pos) => (
                    <ChipButton key={pos} active={filter === pos} onClick={() => setFilter(pos)}>
                      {PART_OF_SPEECH_LABELS_UK[pos]}
                    </ChipButton>
                  ))}
                  <ChipButton active={filter === "not_added"} onClick={() => setFilter("not_added")}>
                    Ще не додані
                  </ChipButton>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-[20px]">
              {loading && <p className={FIELD_HELPER_CLASS}>Завантаження лексики курсу...</p>}
              {loadError && <p className="text-sm text-red-700">{loadError}</p>}

              {!loading && !loadError && manualPicks.length > 0 && (
                <VocabGroupShell title="Додано вручну" countLabel={`${manualPicks.length} ${pluralizeWords(manualPicks.length)}`}>
                  {manualPicks.map((item, i) => (
                    <div key={i} className="flex items-center gap-2 border-b-[0.5px] border-[#F1E8C8] py-[8px]">
                      <span className="flex-1 text-[14px] font-medium text-[#1A1747]">{item.word}</span>
                      <span className="flex-[1.2] text-[14px] text-[#3A3858]">{item.translation}</span>
                      <PosTag value={item.partOfSpeech} />
                      <button
                        type="button"
                        onClick={() => removeManualPick(i)}
                        aria-label="Прибрати слово"
                        title="Прибрати"
                        className="shrink-0 text-[#B9B3D6] hover:text-[#8A3A20]"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </VocabGroupShell>
              )}

              {!loading &&
                !loadError &&
                scenes?.map((scene) => {
                  const visibleItems = scene.items.filter(
                    (item) => matchesFilter(item, vocabMatchKey(item.word)) && matchesSearch(item)
                  );
                  if (visibleItems.length === 0) return null;
                  const addedInGroup = scene.items.filter((item) => existingKeys.has(vocabMatchKey(item.word))).length;
                  const eligible = visibleItems.filter((item) => !existingKeys.has(vocabMatchKey(item.word)));
                  const allSelected =
                    eligible.length > 0 &&
                    eligible.every((item) => selected.get(vocabMatchKey(item.word))?.ownerId === scene.sceneId);

                  return (
                    <VocabGroupShell
                      key={scene.sceneId}
                      title={`${scene.sceneNumber}. ${scene.sceneTitle}`}
                      countLabel={`${scene.items.length} ${pluralizeWords(scene.items.length)}${addedInGroup > 0 ? ` · ${addedInGroup} вже додано` : ""}`}
                      action={
                        eligible.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleGroupAll(scene, visibleItems)}
                            className="shrink-0 whitespace-nowrap text-[12px] font-bold text-[#2E2A8F] hover:underline"
                          >
                            {allSelected ? "Зняти все" : "Обрати все"}
                          </button>
                        )
                      }
                    >
                      {visibleItems.map((item) => {
                        const key = vocabMatchKey(item.word);
                        const alreadyAdded = existingKeys.has(key);
                        const claim = selected.get(key);
                        const isThisRowSelected = claim?.ownerId === scene.sceneId;
                        const isBlockedByOther = Boolean(claim) && claim?.ownerId !== scene.sceneId;
                        const disabled = alreadyAdded || isBlockedByOther;

                        return (
                          <div key={key} className="flex flex-col gap-0.5 border-b-[0.5px] border-[#F1E8C8] py-[8px]">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isThisRowSelected}
                                disabled={disabled}
                                onChange={() => toggleRow(scene.sceneId, item)}
                                style={{ width: 22, height: 22, accentColor: "#2E2A8F" }}
                                className="shrink-0 rounded"
                                aria-label={item.word}
                              />
                              <span
                                className={`flex-1 text-[14px] font-medium ${disabled ? "text-[#A6A4BC]" : "text-[#1A1747]"}`}
                              >
                                {item.word}
                              </span>
                              <span className={`flex-[1.2] text-[14px] ${disabled ? "text-[#A6A4BC]" : "text-[#3A3858]"}`}>
                                {item.translation}
                              </span>
                              <PosTag value={item.partOfSpeech} />
                              {alreadyAdded && <Badge>Вже додано</Badge>}
                            </div>
                            {isBlockedByOther && (
                              <p className="pl-[30px] text-[12px] text-[#9A98B5]">
                                Це слово вже обрано з іншої сцени
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </VocabGroupShell>
                  );
                })}

              {!loading && !loadError && scenes?.length === 0 && manualPicks.length === 0 && (
                <p className={`${FIELD_HELPER_CLASS} !mt-0 py-4`}>
                  В інших сценах курсу ще немає лексики. Додайте слова вручну.
                </p>
              )}

              {!loading && !loadError && (
                <div className="py-3">
                  {showManualForm ? (
                    <div className="flex flex-col gap-2 rounded-[14px] border border-[#E8D9A6] bg-[#FFFCF2] p-[12px_14px]">
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={manualWord}
                          onChange={(e) => setManualWord(e.target.value)}
                          placeholder="Слово/фраза"
                          className={`${VOCAB_CARD_INPUT_CLASS} flex-1`}
                        />
                        <input
                          value={manualTranslation}
                          onChange={(e) => setManualTranslation(e.target.value)}
                          placeholder="Переклад"
                          className={`${VOCAB_CARD_INPUT_CLASS} flex-1`}
                        />
                        <select
                          value={manualPos}
                          onChange={(e) => setManualPos(e.target.value)}
                          className={`${VOCAB_CARD_INPUT_CLASS} w-[160px]`}
                        >
                          <option value="">Частина мови —</option>
                          {PART_OF_SPEECH_ORDER.map((pos) => (
                            <option key={pos} value={pos}>
                              {PART_OF_SPEECH_LABELS_UK[pos]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={addManualWord}
                          disabled={!manualWord.trim()}
                          className={`${INDIGO_CHIP_CLASS}`}
                        >
                          Додати
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowManualForm(false)}
                          className="text-sm text-neutral-500 hover:underline"
                        >
                          Згорнути
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowManualForm(true)}
                      className={DASHED_GOLD_TILE_CLASS}
                    >
                      + Додати слово вручну
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex h-[78px] shrink-0 items-center gap-3 border-t-[2.5px] border-[#E2C45E] bg-white px-[20px]">
              <button
                type="button"
                onClick={applyPicks}
                disabled={selectedCount === 0}
                className={SAVE_PILL_CLASS}
              >
                Додати обрані · {selectedCount}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedCount === 0}
                className="text-sm text-neutral-500 hover:underline disabled:opacity-50"
              >
                Зняти все
              </button>
              <button type="button" onClick={handleClose} className="text-sm text-neutral-500 hover:underline">
                Скасувати
              </button>
              <p className="ml-auto shrink-0 text-right text-[12px] text-[#7A789A]">
                Обрано {selectedCount} з {totalRows} · вже додано {alreadyAddedCount}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function pluralizeWords(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "слово";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "слова";
  return "слів";
}

function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? INDIGO_CHIP_CLASS
          : "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D7D4F0] bg-white px-3 text-[13px] font-bold text-[#2E2A8F] hover:bg-[#F6F5FD]"
      }
    >
      {children}
    </button>
  );
}

function VocabGroupShell({
  title,
  countLabel,
  action,
  children,
}: {
  title: string;
  countLabel: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3 overflow-clip rounded-[12px] border border-[#F1E8C8]">
      <div className="flex items-center gap-2 bg-[#FBF4DC] py-[8px] pl-[14px] pr-[10px]" style={{ borderLeft: "4px solid #E2C45E" }}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold text-[#1A1747]">{title}</p>
          <p className="text-[12px] text-[#8A6A1C]">{countLabel}</p>
        </div>
        {action}
      </div>
      <div className="px-[14px]">{children}</div>
    </div>
  );
}

function PosTag({ value }: { value?: string | null }) {
  const pos = normalizePartOfSpeech(value);
  if (!pos) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-[6px] bg-[#EEEDFB] px-[6px] py-[2px] text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#2E2A9A] ${TAG_MIN_WIDTH_CLASS}`}
    >
      {PART_OF_SPEECH_LABELS_UK[pos]}
    </span>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-[#F1E8C8] px-[8px] py-[2px] text-[11px] font-bold text-[#8A6A1C]">
      {children}
    </span>
  );
}

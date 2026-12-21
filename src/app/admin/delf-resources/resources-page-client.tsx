"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Check } from "lucide-react";
import type { ResourceLibraryBlock } from "@/lib/delf/resources";
import { DELF_RESOURCE_ICONS, type DelfResourceIcon } from "@/lib/delf/resources-types";
import { DELF_RESOURCE_ICON_COMPONENTS } from "@/lib/delf/resource-icons";
import { createBlock, reorderBlocks } from "./actions";
import { LangTitleDescFields, type LangTitleDescValue } from "./lang-title-desc-fields";
import { BlockCard } from "./block-card";
import { HINT_TEXT } from "@/lib/typography-styles";

const EMPTY_FORM: LangTitleDescValue = {
  titleUk: "",
  titleFr: "",
  titleEn: "",
  descriptionUk: "",
  descriptionFr: "",
  descriptionEn: "",
};

export function ResourcesPageClient({ initialBlocks }: { initialBlocks: ResourceLibraryBlock[] }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(initialBlocks[0] ? [initialBlocks[0].id] : []));
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<LangTitleDescValue>(EMPTY_FORM);
  const [icon, setIcon] = useState<DelfResourceIcon>("compass");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleExpand(blockId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  }

  async function handleCreateBlock() {
    setSaving(true);
    setError(null);
    const result = await createBlock({
      titleUk: form.titleUk,
      titleFr: form.titleFr || null,
      titleEn: form.titleEn || null,
      descriptionUk: form.descriptionUk || null,
      descriptionFr: form.descriptionFr || null,
      descriptionEn: form.descriptionEn || null,
      icon,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setForm(EMPTY_FORM);
    setIcon("compass");
    setCreating(false);
    router.refresh();
  }

  async function handleMoveBlock(blockId: string, direction: -1 | 1) {
    const ids = initialBlocks.map((b) => b.id);
    const index = ids.indexOf(blockId);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const result = await reorderBlocks(ids);
    if (result.ok) router.refresh();
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      {creating ? (
        <div className="delf-res-block-card flex flex-col gap-3 p-4">
          <LangTitleDescFields value={form} onChange={setForm} withDescription idPrefix="new-block" />
          <div className="flex flex-wrap gap-2">
            {DELF_RESOURCE_ICONS.map((name) => {
              const Comp = DELF_RESOURCE_ICON_COMPONENTS[name];
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setIcon(name)}
                  aria-pressed={icon === name}
                  aria-label={name}
                  title={name}
                  className="admin-pill"
                  style={{ width: 44, height: 44, padding: 0, borderRadius: 14 }}
                >
                  <Comp size={18} aria-hidden="true" />
                </button>
              );
            })}
          </div>
          {error && <p className={HINT_TEXT}>{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={handleCreateBlock} disabled={saving || !form.titleUk.trim()} className="admin-primary-pill disabled:opacity-50">
              <Check size={14} aria-hidden="true" />
              {saving ? "Створюємо…" : "Створити блок"}
            </button>
            <button type="button" onClick={() => setCreating(false)} className="admin-pill">
              Скасувати
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setCreating(true)} className="admin-primary-pill self-start">
          <Plus size={16} aria-hidden="true" />
          Додати блок
        </button>
      )}

      {initialBlocks.length === 0 && !creating && <p className={HINT_TEXT}>Блоків ще немає.</p>}

      <div className="flex flex-col gap-3">
        {initialBlocks.map((block, i) => (
          <BlockCard
            key={block.id}
            block={block}
            expanded={expanded.has(block.id)}
            onToggleExpand={() => toggleExpand(block.id)}
            canMoveUp={i > 0}
            canMoveDown={i < initialBlocks.length - 1}
            onMove={(direction) => handleMoveBlock(block.id, direction)}
          />
        ))}
      </div>
    </div>
  );
}

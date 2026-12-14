"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  GripVertical,
  Video,
  MessageSquare,
  Link2,
  ListChecks,
  BookOpen,
  ChevronDown,
  ChevronUp,
  type LucideIcon,
} from "lucide-react";
import { reorderSceneBlocks } from "@/app/admin/scenes/actions";
import { SCENE_CONTENT_BLOCK_ICON } from "@/lib/exercises/task-type-meta";
import { blockDomId } from "@/lib/block-dom-id";
import { arrayMove, computeInsertIndex, resolveDropSide, type DropSide } from "@/lib/sortable-list";
import { Z_STICKY_HEADER } from "@/lib/z-layers";
import { useT } from "@/lib/i18n/context";
import {
  BLOCK_CARD_CLASS,
  BLOCK_HEADER_CLASS,
  BLOCK_HEADER_STUCK_BASE_CLASS,
  blockHeaderStuckBorderStyle,
  BLOCK_TYPE_STUCK_GRADIENT,
  BLOCK_TYPE_STUCK_GRADIENT_UNKNOWN,
  blockHeaderStuckGradientStyle,
  BLOCK_ICON_TILE_STUCK_CLASS,
  STUCK_COLLAPSE_PILL_CLASS,
  BLOCK_OPEN_BADGE_STYLE,
  BLOCK_OPEN_BADGE_STYLE_UNKNOWN,
  OPEN_BADGE_CLASS,
  BLOCK_BODY_CLASS,
  BLOCK_COLLAPSE_BTN_CLASS,
  BLOCK_TYPE_ACCENT,
  BLOCK_TYPE_ACCENT_UNKNOWN,
  TOGGLE_PILL_CLASS,
  GOLD_UNDERLINE_SM_STYLE,
} from "./scene-edit-styles";

// refId — null для 4 фіксованих типів (video/script/link/task, рівно один
// на сцену); для type === "content" — id самого scene_content_blocks-рядка,
// що відрізняє один довільний блок від іншого (їх може бути скільки
// завгодно, на відміну від фіксованих). contentType — лише для "content"
// (text/audio/video/embed/script/links, домен SCENE_CONTENT_BLOCK_*, НЕ
// TASK_GROUP_CONTENT_* — той про інший домен, task_groups.content_type),
// визначає іконку/колір цього конкретного блоку.
type Block = { type: string; refId: string | null; label: string; contentType?: string };

// Відоме явище: React інколи показує попередження "unique key prop" для
// цього списку нестабільно в dev-режимі (з'являється й зникає без зміни
// коду чи даних). Перевірено й спростовано: дублікати в БД (SQL — 0
// рядків), логіка blockKey() (жодного реального дублікату ключа не
// знайдено), розширення браузера (відтворено й в чистому incognito).
// Не впливає на функціональність. Ігнорувати, якщо не з'явиться в
// продакшн-білді.
//
// Унікальний ключ блоку для React key/DnD/lookup — type сам по собі більше
// не унікальний для "content" (кількох блоків із цим типом може бути кілька
// на одну сцену), тому ключ = refId, коли він є, інакше type. Формат
// "content:${refId}" НЕ можна змінювати для звичайного випадку — той самий
// рядок будують anchor-посилання в багатьох інших файлах напряму
// (blockDomId(`content:${block.refId}`), page.tsx і сусідні actions.ts), не
// через цю функцію.
//
// index — фолбек ЛИШЕ для аномалії даних: "content"-рядок із refId === null
// (втрачений/задвоєний зв'язок зі scene_content_blocks — звідси й захисна
// перевірка `!block.refId` у page.tsx, де contentByKey будується). Два такі
// рядки без index колізували б на однаковому ключі "content" (React
// warning "Each child... unique key", SceneBlockList/AdminScenePage) —
// звідси й додавання. Фіксовані типи (video/script/link/task, завжди рівно
// один на сцену) index НЕ отримують — їхній ключ (просто block.type) теж
// анкор в інших місцях (напр. blockDomId("task")), тому мусить лишитись
// без змін.
function blockKey(block: Block, index: number): string {
  if (block.refId) return `content:${block.refId}`;
  return block.type === "content" ? `content:${index}` : block.type;
}

// localStorage-backed collapsedKeys (переживає перезавантаження сторінки,
// на відміну від sessionStorage раніше) — через useSyncExternalStore, не
// useState+useEffect: сховище недоступне під час SSR, тож просте
// "прочитати в ефекті й setState" дало б і hydration mismatch (сервер
// рендерить дефолт, клієнтський перший рендер — уже інше), і саму лінтер-
// помилку react-hooks/set-state-in-effect. useSyncExternalStore — офіційно
// призначений саме для синхронізації зі сховищем, недоступним на сервері
// (getServerSnapshot повертає null — SSR завжди бачить лише дефолт).
// Підписка — власний мінімальний pub-sub (не подія "storage": та не
// спрацьовує для змін у тій самій вкладці, яка сама їх і зробила).
// try/catch навколо кожного звернення до localStorage — якщо сховище
// недоступне (приватний режим тощо), поведінка як без збереження взагалі
// (дефолтний collapsedKeys щоразу), без падіння.
function useCollapsedKeys(storageKey: string, defaultKeys: () => Set<string>) {
  const listenersRef = useRef(new Set<() => void>());

  const subscribe = useCallback((onStoreChange: () => void) => {
    listenersRef.current.add(onStoreChange);
    return () => listenersRef.current.delete(onStoreChange);
  }, []);

  const getSnapshot = useCallback(() => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }, [storageKey]);

  const getServerSnapshot = useCallback(() => null, []);

  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const collapsedKeys = useMemo(() => {
    if (raw == null) return defaultKeys();
    try {
      return new Set<string>(JSON.parse(raw) as string[]);
    } catch {
      return defaultKeys();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  function setCollapsedKeys(updater: (prev: Set<string>) => Set<string>) {
    const next = updater(collapsedKeys);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      // сховище недоступне (приватний режим тощо) — далі не пишемо, але й
      // не падаємо
    }
    listenersRef.current.forEach((onStoreChange) => onStoreChange());
  }

  return [collapsedKeys, setCollapsedKeys] as const;
}

// Іконка за типом БЛОКУ сцени (video/script/link/task/vocab) — інший,
// паралельний домен, ніж CATEGORY_COLORS у task-type-meta.ts (там за
// категорією ТИПУ ВПРАВИ, тут — за фіксованим набором із 5 блоків самої
// сцени). Колір тепер — BLOCK_TYPE_ACCENT (scene-edit-styles.ts, задача
// "approved design", п.4 "keep the existing mapping from block type to
// color, just recolor to these values"), не тут: цей об'єкт лишається
// лише для іконки-глифа.
const BLOCK_ICON: Record<string, LucideIcon> = {
  video: Video,
  script: MessageSquare,
  // Link2, не PlayCircle — блок веде на зовнішні тренажери (Quizlet/
  // Wordwall), той самий глиф, що вже для типу вправи "link" у
  // task-type-meta.ts.
  link: Link2,
  task: ListChecks,
  vocab: BookOpen,
};

// Задача "sticky block header" — виявляє "прилипання" заголовка через
// IntersectionObserver на 1px сентинелі ОДРАЗУ ПЕРЕД заголовком (НЕ
// scroll-listener): поки сентинель видимий, заголовок ще в звичайному
// потоці; щойно прокрутка виносить сентинель ЗА верхній край найближчого
// скрол-контейнера (.cabinet-panel, спільний кабінет-шелл — знаходимо
// його через closest, нічого в самому layout.tsx не чіпаємо), заголовок
// рівно в ЦЮ ж мить починає прилипати (сентинель лежить впритул перед
// ним у звичайному потоці) — isIntersecting === false саме тоді.
// root:null (viewport) як фолбек, якщо .cabinet-panel раптом не
// знайдеться (сторінка поза очікуваним shell-ом).
function useStuckDetection(disabled: boolean): [boolean, (el: HTMLDivElement | null) => void] {
  const [stuck, setStuck] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const setSentinel = useCallback((el: HTMLDivElement | null) => {
    sentinelRef.current = el;
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) return;
    const root = el.closest<HTMLElement>(".cabinet-panel");
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
      root: root ?? null,
      threshold: 0,
    });
    observer.observe(el);
    observerRef.current = observer;
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  // Перетягування — задача, п.5 "disable stickiness... while a block is
  // being dragged": поки disabled, заголовок цього блоку static (JSX
  // нижче), sticky-обчислення браузера зупиняються — "stuck" тут
  // примусово false (не окремий ефект із setState: сам stuck-стан
  // лишається застарілим фоном, але повернене значення нижче вже його
  // маскує, тінь/лінія ніколи не намальовані на нелипкому заголовку).
  return [disabled ? false : stuck, setSentinel];
}

function SceneBlockCard({
  domId,
  blockType,
  label,
  BlockIcon,
  accentColor,
  accentTint,
  selected,
  isDragging,
  collapsed,
  dropBefore,
  dropAfter,
  bodyContent,
  onBlockRef,
  onHeaderRef,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDragEndCard,
  onDrop,
  onClickHandle,
  onToggleCollapsed,
}: {
  domId: string;
  blockType: string;
  label: string;
  BlockIcon: LucideIcon | undefined;
  accentColor: string;
  accentTint: string;
  selected: boolean;
  isDragging: boolean;
  collapsed: boolean;
  dropBefore: boolean;
  dropAfter: boolean;
  bodyContent: ReactNode;
  onBlockRef: (el: HTMLDivElement | null) => void;
  onHeaderRef: (el: HTMLDivElement | null) => void;
  onDragStart: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDragEndCard: () => void;
  onDrop: (e: DragEvent) => void;
  onClickHandle: () => void;
  onToggleCollapsed: () => void;
}) {
  const { t } = useT();
  const [stuckRaw, setSentinel] = useStuckDetection(isDragging);
  // "Стик" візуально має сенс лише для РОЗГОРНУТОГО блоку (задача,
  // саме формулювання "header of an expanded block sticks") — згорнутий
  // блок і так увесь — цей заголовок, "прилипання" до самого себе
  // виглядало б як мерехтіння кольору під час звичайного скролу повз.
  const stuck = stuckRaw && !collapsed;
  const gradient = BLOCK_TYPE_STUCK_GRADIENT[blockType] ?? BLOCK_TYPE_STUCK_GRADIENT_UNKNOWN;
  const openBadge = BLOCK_OPEN_BADGE_STYLE[blockType] ?? BLOCK_OPEN_BADGE_STYLE_UNKNOWN;

  return (
    <div ref={onBlockRef} id={domId} className="relative scroll-mt-4">
      {dropBefore && (
        <span className="absolute -top-[7px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
      )}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDragEnd={onDragEndCard}
        onDrop={onDrop}
        className={BLOCK_CARD_CLASS}
        style={{ borderLeft: `7px solid ${accentColor}` }}
      >
        {/* 1px-сентинель — лежить ОДРАЗУ перед заголовком у звичайному
            потоці (не має власної висоти в розкладці, aria-hidden — суто
            службовий вузол), useStuckDetection вище спостерігає саме за
            ним. */}
        <div ref={setSentinel} aria-hidden className="h-0 w-full" />
        {/* Липкий заголовок — top: calc(-1 * var(--admin-panel-pt))
            замість голого top:0 (задача-фікс "flush sticky bars,
            компенсація в sticky-офсеті" — .cabinet-panel несе власний
            padding-top, top:0 зупинявся б на ньому, не на справжньому
            краю скролу; --admin-panel-pt — globals.css, та сама
            .cabinet-panel, скоуп .admin-course-scroll-lock). Прилипає,
            лише поки ПОТОЧНА картка (прямий предок, overflow-clip,
            scene-edit-styles.ts) не проскролилась повз — звідси "кожен
            блок має власний заголовок, що природно замінюється
            наступним". Поки isDragging — position:static (задача, п.5):
            інакше драг-прев'ю спотворюється липким позиціюванням.
            Градієнт/рамка/тінь (BLOCK_HEADER_STUCK_BASE_CLASS +
            inline-стилі нижче) — лише коли stuck. */}
        <div
          ref={onHeaderRef}
          className={`${isDragging ? "static" : `sticky top-[calc(-1*var(--admin-panel-pt))] ${Z_STICKY_HEADER}`} ${BLOCK_HEADER_CLASS} ${
            stuck ? BLOCK_HEADER_STUCK_BASE_CLASS : selected ? "bg-[#FBF3D9]" : "bg-white"
          }`}
          style={stuck ? { ...blockHeaderStuckGradientStyle(gradient), ...blockHeaderStuckBorderStyle(accentColor) } : undefined}
        >
          <button
            type="button"
            draggable
            onDragStart={onDragStart}
            onClick={onClickHandle}
            className="flex flex-1 cursor-grab items-center gap-3 text-left active:cursor-grabbing"
          >
            <GripVertical size={18} className="shrink-0 text-[#B9B3D6]" aria-hidden="true" />
            <span
              className={stuck ? BLOCK_ICON_TILE_STUCK_CLASS : "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px]"}
              style={{ background: stuck ? accentColor : accentTint }}
            >
              {BlockIcon && (
                <BlockIcon size={stuck ? 20 : 18} style={{ color: stuck ? "#FFFFFF" : accentColor }} aria-hidden="true" />
              )}
            </span>
            <span className={stuck ? "text-[21px] font-extrabold text-[#1A1747]" : "text-[19px] font-extrabold text-[#1A1747]"}>
              {label}
            </span>
            {stuck && (
              <span
                className={OPEN_BADGE_CLASS}
                style={{ color: openBadge.color, borderColor: openBadge.border }}
              >
                {t("admin.sceneBlockOpenBadge")}
              </span>
            )}
          </button>
          {stuck ? (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Згорнути блок"
              aria-expanded={true}
              title="Згорнути"
              className={STUCK_COLLAPSE_PILL_CLASS}
            >
              <ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" />
              {t("button.collapse")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? "Розгорнути блок" : "Згорнути блок"}
              aria-expanded={!collapsed}
              title={collapsed ? "Розгорнути" : "Згорнути"}
              className={BLOCK_COLLAPSE_BTN_CLASS}
            >
              <ChevronDown size={18} className={`transition-transform ${collapsed ? "" : "rotate-180"}`} />
            </button>
          )}
        </div>
        <div className={collapsed ? "hidden" : BLOCK_BODY_CLASS}>
          {bodyContent}
          {/* Завжди, не лише для "помітно довгих" блоків — визначити
              реальну відрендерену висоту тут довелось би виміром DOM
              (ResizeObserver на кожен блок), а вміст contentByKey —
              непрозорий ReactNode (DialogueEditor/VocabTable/TaskDragList/
              довільні content-блоки), тож надійно виміряти складно й не
              варте цього заради дрібної косметики: кнопка на короткому
              блоці — не завада, довгий блок без неї — реальна незручність. */}
          <button type="button" onClick={onToggleCollapsed} className={`mt-3 ${TOGGLE_PILL_CLASS}`}>
            <ChevronUp size={14} aria-hidden="true" />
            Згорнути
          </button>
        </div>
      </div>
      {dropAfter && (
        <span className="absolute -bottom-[7px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
      )}
    </div>
  );
}

// Той самий click+drag insert-патерн, що й у студентському SortableTileRow —
// клік на ручку однієї групи, потім клік на ручку іншої ставить першу рівно
// на місце другої (arrayMove); drag-and-drop робить те саме через
// ручку-заголовок (не через весь блок, щоб не заважати виділенню тексту/
// роботі з полями всередині), з визначенням "до"/"після" за верхньою/
// нижньою половиною картки під курсором (src/lib/sortable-list.ts).
//
// ВАЖЛИВО: у useState тримаємо лише ПОРЯДОК ({type, refId, label}), не сам
// вміст групи. Раніше сюди клали ще й content: ReactNode прямо в масив — і
// коли LinkDragList усередині цього content отримував новий key (після
// addLink + revalidatePath), SceneBlockList все одно рендерив свій старий,
// заморожений на першому монтуванні масив (бо порядок груп не змінювався,
// компонент не перемонтовувався) — новий LinkDragList просто ніколи не
// діставався до рендеру. contentByKey передається окремим пропом і
// читається напряму на кожному рендері (не копіюється в стан), тож завжди
// свіжий незалежно від того, перемонтувався компонент чи ні.
export function SceneBlockList({
  sceneId,
  initialBlocks,
  contentByKey,
}: {
  sceneId: string;
  initialBlocks: Block[];
  contentByKey: Record<string, ReactNode>;
}) {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [selected, setSelected] = useState<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ key: string; side: DropSide } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Акордеон-згортання — суто візуальне (Tailwind "hidden", не умовний
  // рендер): контент кожного блоку лишається змонтованим, коли згорнутий,
  // щоб не скидати внутрішній стан (DialogueEditor/VocabTable через
  // DialogueStateProvider, LinkDragList, TaskDragList тощо) і щоб приховані
  // форми й надалі коректно сабмітились через requestSubmit() ("Зберегти
  // все"). Зберігається в localStorage по сцені (useCollapsedKeys вище) —
  // переживає не лише redirect() назад із "+ Нова задача" (окрема сторінка
  // /tasks/new), а й повне перезавантаження сторінки.
  const [collapsedKeys, setCollapsedKeys] = useCollapsedKeys(
    `scene-blocks-collapsed:${sceneId}`,
    () => new Set(initialBlocks.map(blockKey))
  );
  // Для scrollIntoView з хеш-якоря (ефект нижче) — той самий DOM-вузол, що
  // вже має id/scroll-mt-4 для якорів (#content-{id} тощо), лише прямий
  // ref замість getElementById, щоб не залежати від того, чи вже
  // змонтовано.
  const blockRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // Окремий ref саме на ЗАГОЛОВОК (не на всю картку) — задача "Collapse
  // behavior", п.4: після згортання/розгортання прокручує саме заголовок
  // у видиму область (block:"nearest", instant), а не весь блок.
  const headerRefs = useRef<Record<string, HTMLDivElement | null>>({});

  function toggleCollapsed(key: string) {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    // requestAnimationFrame — не одразу: collapsedKeys ще не перемалював
    // DOM у той самий синхронний момент (React групує оновлення стану),
    // "nearest" має рахуватись ВЖЕ від нового (згорнутого/розгорнутого)
    // розкладу, інакше прокрутка орієнтується на застарілу висоту.
    requestAnimationFrame(() => {
      headerRefs.current[key]?.scrollIntoView({ behavior: "instant", block: "nearest" });
    });
  }

  function collapseAll() {
    setCollapsedKeys(() => new Set(blocks.map(blockKey)));
  }

  function expandAll() {
    setCollapsedKeys(() => new Set());
  }

  // Перехід за якорем (#content-{id}, #task тощо — з redirect() дій вправ/
  // блоку чи прямого посилання) має показати цільовий блок РОЗГОРНУТИМ,
  // навіть якщо він був згорнутий раніше — інакше посилання приводить на
  // порожній заголовок без видимого вмісту. Ефект (не читання хеша прямо в
  // рендері) — location.hash доступний лише на клієнті, а сам вибір, який
  // блок розгорнути, не впливає на СЕРВЕРНИЙ рендер, тож без ризику
  // hydration-розбіжності: перший клієнтський рендер іще бачить дефолтний
  // collapsedKeys, ефект одразу після монтування виправляє його.
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const targetIndex = blocks.findIndex((b, index) => blockDomId(blockKey(b, index)) === hash);
    if (targetIndex === -1) return;
    const targetKey = blockKey(blocks[targetIndex], targetIndex);
    setCollapsedKeys((prev) => {
      if (!prev.has(targetKey)) return prev;
      const next = new Set(prev);
      next.delete(targetKey);
      return next;
    });
    // Лише на монтуванні (перехід за якорем стається один раз на завантаження
    // сторінки) — не на кожну зміну blocks/collapsedKeys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function moveByIndex(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || fromIndex === -1 || toIndex === -1) return;

    const prev = blocks;
    const next = arrayMove(blocks, fromIndex, toIndex);
    setBlocks(next);
    setError(null);

    // Оптимістичне оновлення — але якщо запис у базу не вдався (напр. RLS
    // мовчки відхилив), відкочуємо локальний порядок назад, інакше адмінка
    // виглядала б "перетягнутою", а насправді нічого не зберіглось.
    const result = await reorderSceneBlocks(
      sceneId,
      next.map((b) => ({ type: b.type, refId: b.refId }))
    );
    if (!result.ok) {
      setBlocks(prev);
      setError(result.error ?? "Не вдалося зберегти новий порядок");
    }
  }

  async function move(fromKey: string, overKey: string, side: DropSide) {
    const fromIndex = blocks.findIndex((b, index) => blockKey(b, index) === fromKey);
    const overIndex = blocks.findIndex((b, index) => blockKey(b, index) === overKey);
    if (fromIndex === -1 || overIndex === -1) return;
    await moveByIndex(fromIndex, computeInsertIndex(fromIndex, overIndex, side));
  }

  function clickHandle(key: string) {
    if (selected === null) {
      setSelected(key);
    } else if (selected === key) {
      setSelected(null);
    } else {
      const fromIndex = blocks.findIndex((b, index) => blockKey(b, index) === selected);
      const toIndex = blocks.findIndex((b, index) => blockKey(b, index) === key);
      void moveByIndex(fromIndex, toIndex);
      setSelected(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}
      {/* Задача "approved design", п.4 — заголовок секції + золота риска
          (та сама структура, що "Сцени" на page.tsx), пілюлі-тоглі
          "Згорнути всі"/"Розгорнути всі" праворуч в одному ряду з ним. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-extrabold text-[#1A1747]">Блоки сцени</h2>
          <div className="mt-[9px] h-[5px] w-[56px] rounded-[3px]" style={GOLD_UNDERLINE_SM_STYLE} />
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={collapseAll} className={TOGGLE_PILL_CLASS}>
            Згорнути всі
          </button>
          <button type="button" onClick={expandAll} className={TOGGLE_PILL_CLASS}>
            Розгорнути всі
          </button>
        </div>
      </div>
      {blocks.map((block, index) => {
        const key = blockKey(block, index);
        const isContent = block.type === "content";
        const BlockIcon = isContent ? SCENE_CONTENT_BLOCK_ICON[block.contentType ?? ""] : BLOCK_ICON[block.type];
        const accent = isContent ? BLOCK_TYPE_ACCENT_UNKNOWN : BLOCK_TYPE_ACCENT[block.type] ?? BLOCK_TYPE_ACCENT_UNKNOWN;
        return (
          <SceneBlockCard
            key={key}
            domId={blockDomId(key)}
            blockType={isContent ? "content" : block.type}
            label={block.label}
            BlockIcon={BlockIcon}
            accentColor={accent.color}
            accentTint={accent.tint}
            selected={selected === key}
            isDragging={draggingKey === key}
            collapsed={collapsedKeys.has(key)}
            dropBefore={dropTarget?.key === key && dropTarget.side === "before"}
            dropAfter={dropTarget?.key === key && dropTarget.side === "after"}
            bodyContent={contentByKey[key]}
            onBlockRef={(el) => {
              blockRefs.current[key] = el;
            }}
            onHeaderRef={(el) => {
              headerRefs.current[key] = el;
            }}
            onDragStart={(e: DragEvent) => {
              e.dataTransfer.setData("text/plain", key);
              setDraggingKey(key);
            }}
            onDragOver={(e: DragEvent) => {
              e.preventDefault();
              if (draggingKey === null) return;
              const side = resolveDropSide(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), "vertical");
              setDropTarget({ key, side });
            }}
            onDragLeave={() => setDropTarget((prev) => (prev?.key === key ? null : prev))}
            onDragEndCard={() => {
              setDraggingKey(null);
              setDropTarget(null);
            }}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              const fromKey = e.dataTransfer.getData("text/plain");
              if (fromKey && dropTarget) void move(fromKey, dropTarget.key, dropTarget.side);
              setDropTarget(null);
            }}
            onClickHandle={() => clickHandle(key)}
            onToggleCollapsed={() => toggleCollapsed(key)}
          />
        );
      })}
    </div>
  );
}

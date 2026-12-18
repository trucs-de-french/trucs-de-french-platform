import Link from "next/link";
import {
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Archive,
  ArchiveRestore,
  CloudUpload,
  Film,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  updateProduct,
  updateProductBackground,
  togglePublish,
  toggleArchive,
  startStudentPreview,
  deleteProductPermanently,
} from "../actions";
import { BackgroundImageField } from "./background-image-field";
import { FillColorField } from "./fill-color-field";
import { deleteMaterial } from "@/app/admin/materials/actions";
import { SaveForm } from "@/components/save-form";
import { SubmitButton } from "@/components/submit-button";
import {
  CoverFocusField,
  LIBRARY_CARD_PREVIEW_RATIO,
  CAROUSEL_SLIDE_PREVIEW_RATIO,
  CONTINUE_CARD_PREVIEW_RATIO,
} from "./cover-focus-field";
import { InlineSaveButton } from "./inline-save-button";
import { ConfirmForm } from "@/components/confirm-form";
import { GoToTestForm } from "./go-to-test-form";
import { SceneDragList } from "./scene-drag-list";
import { LevelUiLangFields } from "../level-ui-lang-fields";
import { FilmMetadataFields } from "./film-metadata-fields";
import { PageHeader } from "@/components/cabinet/page-header";
import { CardTitle } from "@/components/cabinet/card-title";
import { CopyTrialLinkButton } from "./copy-trial-link-button";
import { HINT_TEXT } from "@/lib/typography-styles";
import { BUTTON_SECONDARY, BUTTON_DANGER } from "@/lib/button-styles";
import { INPUT_BORDER } from "@/lib/input-styles";
import { ICON_BTN_CLASS, ICON_BTN_DANGER_CLASS } from "./icon-button-style";
import { CourseStickyActions } from "./course-sticky-actions";
import { MATERIAL_CATEGORY_ORDER, MATERIAL_CATEGORY_LABELS, isMaterialCategory } from "@/lib/delf/material-categories";
import { FIELD_LABEL_CLASS } from "./gold-field-styles";
import { INDIGO_CHIP_CLASS } from "./scenes/[sceneId]/scene-edit-styles";

// Задача-редизайн "DELF course page, white cards" — та сама картка-
// рамка для Тести/Examens blancs/Матеріали: 2px #e4cf94, radius 22px,
// білий фон (на відміну від .cabinet-card, що бере --cabinet-line/22px —
// той самий radius, але інший, тонший бордер/токен-колір — задача прямо
// дає СВІЙ hex/товщину, тож окрема константа, не перевикористання
// .cabinet-card). Заголовок секції — CardTitle (та сама золота риска, що
// "Рівні", задача прямо просить "like Рівні") поверх цієї картки.
const DELF_SECTION_CARD_CLASS = "rounded-[22px] border-[2px] border-[#e4cf94] bg-white p-5";

type TestTileStatus = "empty" | "draft" | "published";

// Кольори плиток тестів/examens blancs (задача дає hex напряму) —
// published/draft НЕ пов'язані зі світлою/темною темою сайту (адмінка
// лишається форсовано світлою) — це два РІЗНІ статуси в ОДНІЙ темі.
function testTileClass(status: TestTileStatus): string {
  if (status === "published") return "bg-[linear-gradient(160deg,#4b46da,#2f2c6b)] text-white";
  if (status === "draft") return "bg-[linear-gradient(160deg,#f3d98b,#d9b765)] text-[#2a2160]";
  return "bg-[#fffdf7] border border-[#d9b765] text-[#a39f82]";
}

// Статус-пілюля заголовка курсу — ті самі три стани, що крап-індикатор
// курсу в дереві рейки (course-sidebar.tsx): опубліковано/чернетка/архів,
// похідне з тих самих полів (is_published/archived_at), жодної нової
// колонки. Задача-редизайн "pills row under the title" — пілюля тепер
// ОДНА й та сама пофарбована "рамка" (bg #EEEDFB/text #2E2A9A) для всіх
// трьох станів, статус передає лише крап зліва (STATUS_DOT_CLASS) — не
// той самий .admin-status-pill, що courses/page.tsx (список курсів,
// незмінний, свій власний вигляд пілюлі лишається там).
type ProductStatus = "published" | "draft" | "archived";
function productStatus(p: { is_published: boolean; archived_at: string | null }): ProductStatus {
  if (p.archived_at) return "archived";
  return p.is_published ? "published" : "draft";
}
const STATUS_PILL_LABEL: Record<ProductStatus, string> = {
  published: "Опубліковано",
  draft: "Чернетка",
  archived: "Архів",
};
const STATUS_DOT_CLASS: Record<ProductStatus, string> = {
  published: "bg-[#3DD68C] shadow-[0_0_0_3px_rgba(61,214,140,0.25)]",
  draft: "bg-[#9A98B5] shadow-[0_0_0_3px_rgba(154,152,181,0.25)]",
  archived: "bg-[#C9A24A] shadow-[0_0_0_3px_rgba(201,162,74,0.25)]",
};

const TYPE_LABEL: Record<string, string> = {
  film: "Фільм",
  delf: "DELF",
};
const TYPE_ICON: Record<string, LucideIcon> = {
  film: Film,
  delf: GraduationCap,
};

// Пілюлі-дії заголовка курсу («Переглянути як студент»/«Зняти з
// публікації»/«Опублікувати»/«Архівувати»/«Відновити курс») — кожна своїм
// кольором, залита тонована пілюля (fill+border+text), а не контурна
// нейтральна: задача прямо дає hex для кожної ролі (жодного чистого
// червоного — "Зняти з публікації" притлумлений коралово-червоний, не
// red-500/600). INDIGO — "Переглянути як студент" і "Відновити" (архівний
// курс повертається до того самого indigo-акценту, що перегляд); GREEN —
// лише "Опублікувати" (чернетка → публікація); RED/CORAL — "Зняти з
// публікації"; GOLD — "Архівувати".
const ACTION_PILL_BASE =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50";
const ACTION_PILL_INDIGO = `${ACTION_PILL_BASE} bg-[#EEEDFB] border-[#4540C8] text-[#2E2A9A] hover:bg-[#e4e2f9]`;
const ACTION_PILL_RED = `${ACTION_PILL_BASE} bg-[#FCECE9] border-[#D45A4A] text-[#8F2A1F] hover:bg-[#f9ddd7]`;
const ACTION_PILL_GOLD = `${ACTION_PILL_BASE} bg-[#FBF3D9] border-[#C9A24A] text-[#6B4A00] hover:bg-[#f7eac2]`;
const ACTION_PILL_GREEN = `${ACTION_PILL_BASE} bg-[#DDF1EA] border-[#1F8F72] text-[#0F5B47] hover:bg-[#cce8df]`;

// Пілюлі під заголовком (тип курсу + статус) — задача-редизайн "approved
// design": замінює колишнє "сіре серифне слово «Фільм»" (TYPE_PILL) і
// колишню пілюлю в одному рядку з назвою (STATUS_PILL, тепер тут,
// одного вигляду для всіх статусів — лише крап зліва різний, вище).
const TYPE_PILL =
  "inline-flex h-8 items-center gap-[7px] rounded-full bg-[linear-gradient(90deg,#E8CC7A,#D9B95E)] py-1.5 pl-[11px] pr-3.5 text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#2A2160]";
const STATUS_PILL =
  "inline-flex h-8 items-center gap-2 rounded-full bg-[#EEEDFB] px-3.5 py-1.5 text-[13.5px] font-extrabold text-[#2E2A9A]";

export default async function AdminCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data: product } = await supabase.from("products").select("*").eq("id", id).single();
  if (!product) notFound();

  const isFilm = product.type === "film";

  const { data: scenes } = isFilm
    ? await supabase
        .from("scenes")
        .select("id, title, order_index, thumbnail_url, thumbnail_focus_x, thumbnail_focus_y")
        .eq("product_id", id)
        .order("order_index")
    : { data: null };

  // Флет-список задач замінено сіткою тестів (Крок 3) — DELF-контент тепер
  // живе на окремих сторінках /tests/[testNumber] (Крок 2), тут потрібні
  // лише к-сть задач/блоків на кожен номер тесту, не самі рядки. Той самий
  // принцип, що вже в студентському DelfTestGrid — жодної окремої таблиці
  // "тестів", номер існує лише як delf_test_number на задачах/блоках.
  // .is("task_group_id", null) на tasks — самостійні задачі тесту, БЕЗ
  // членів блоків (ті мають delf_test_number=null на собі, успадковують
  // номер від групи, і тому й так не потрапили б у цей підрахунок).
  // .eq("delf_kind", "test") — ізоляція від examens blancs (окрема сітка
  // нижче, та сама таблиця/колонки, інший kind, 0082_delf_exam_blanc_kind.sql):
  // без цього фільтра "Тест 3" тут показував би к-сть задач Examen blanc №3
  // теж (номери 1-30 і 1-5 перетинаються).
  const { data: delfTasks } = !isFilm
    ? await supabase
        .from("tasks")
        .select("delf_test_number")
        .eq("product_id", id)
        .eq("delf_kind", "test")
        .is("scene_id", null)
        .is("material_id", null)
        .is("task_group_id", null)
        .not("delf_test_number", "is", null)
    : { data: null };

  const { data: delfTaskGroups } = !isFilm
    ? await supabase
        .from("task_groups")
        .select("delf_test_number")
        .eq("product_id", id)
        .eq("delf_kind", "test")
        .is("scene_id", null)
        .is("material_id", null)
        .not("delf_test_number", "is", null)
    : { data: null };

  const taskCountByTest = new Map<number, number>();
  for (const row of delfTasks ?? []) {
    const n = row.delf_test_number as number;
    taskCountByTest.set(n, (taskCountByTest.get(n) ?? 0) + 1);
  }
  const groupCountByTest = new Map<number, number>();
  for (const row of delfTaskGroups ?? []) {
    const n = row.delf_test_number as number;
    groupCountByTest.set(n, (groupCountByTest.get(n) ?? 0) + 1);
  }
  const testNumbers = [
    ...new Set([...taskCountByTest.keys(), ...groupCountByTest.keys()]),
  ].sort((a, b) => a - b);
  // Наступний вільний номер у діапазоні 1-30 — null, якщо всі зайняті
  // (доповнює ручне введення в GoToTestForm, не єдиний спосіб додати тест).
  let nextFreeTestNumber: number | null = null;
  for (let n = 1; n <= 30; n++) {
    if (!testNumbers.includes(n)) {
      nextFreeTestNumber = n;
      break;
    }
  }

  // Суто візуальний статус для плиток сітки (0035_delf_test_published.sql)
  // — відсутній рядок трактується як чернетка, ніколи як "заблоковано";
  // "заблоковано" визначається окремо, лише відсутністю в testNumbers.
  const { data: publishedTests } = !isFilm
    ? await supabase
        .from("delf_tests")
        .select("test_number")
        .eq("product_id", id)
        .eq("kind", "test")
        .eq("is_published", true)
    : { data: null };
  const publishedTestNumbers = new Set((publishedTests ?? []).map((r) => r.test_number));

  // "Examens blancs" (0082_delf_exam_blanc_kind.sql) — та сама похідна
  // логіка, що звичайні тести вище (к-сть задач/блоків + published), лише
  // delf_kind/kind="examen_blanc" і фіксовані номери 1-5 (TOTAL_EXAMENS_
  // BLANCS), не 1-30.
  const TOTAL_EXAMENS_BLANCS = 5;
  const [{ data: examenTasks }, { data: examenTaskGroups }, { data: publishedExamens }] = !isFilm
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("delf_test_number")
          .eq("product_id", id)
          .eq("delf_kind", "examen_blanc")
          .is("scene_id", null)
          .is("material_id", null)
          .is("task_group_id", null)
          .not("delf_test_number", "is", null),
        supabase
          .from("task_groups")
          .select("delf_test_number")
          .eq("product_id", id)
          .eq("delf_kind", "examen_blanc")
          .is("scene_id", null)
          .is("material_id", null)
          .not("delf_test_number", "is", null),
        supabase
          .from("delf_tests")
          .select("test_number")
          .eq("product_id", id)
          .eq("kind", "examen_blanc")
          .eq("is_published", true),
      ])
    : [{ data: null }, { data: null }, { data: null }];
  const examenTestNumbers = new Set([
    ...(examenTasks ?? []).map((r) => r.delf_test_number as number),
    ...(examenTaskGroups ?? []).map((r) => r.delf_test_number as number),
  ]);
  const publishedExamenNumbers = new Set((publishedExamens ?? []).map((r) => r.test_number));

  // Пробний тест (0084_delf_trial_test.sql) — ОДИН trial-рядок на продукт,
  // той самий редактор (?kind=trial, testNumber завжди 1 — єдиний trial-
  // номер дозволений унікальним індексом delf_tests_one_trial_per_product),
  // та сама похідна логіка "порожній/чернетка/опубліковано", що examens
  // blancs вище, лише без сітки (один елемент, не 5).
  const [{ data: trialTasks }, { data: trialTaskGroups }, { data: trialDelfTest }] = !isFilm
    ? await Promise.all([
        supabase
          .from("tasks")
          .select("id")
          .eq("product_id", id)
          .eq("delf_kind", "trial")
          .is("scene_id", null)
          .is("material_id", null)
          .is("task_group_id", null)
          .limit(1),
        supabase
          .from("task_groups")
          .select("id")
          .eq("product_id", id)
          .eq("delf_kind", "trial")
          .is("scene_id", null)
          .is("material_id", null)
          .limit(1),
        supabase
          .from("delf_tests")
          .select("test_number, is_published")
          .eq("product_id", id)
          .eq("kind", "trial")
          .maybeSingle(),
      ])
    : [{ data: null }, { data: null }, { data: null }];
  const trialExists = (trialTasks?.length ?? 0) > 0 || (trialTaskGroups?.length ?? 0) > 0;
  const trialTestNumber = trialDelfTest?.test_number ?? 1;
  const trialPublished = trialDelfTest?.is_published ?? false;
  const trialLevelSlug =
    product.level && ["A1", "A2", "B1", "B2"].includes(product.level)
      ? `delf-${product.level.toLowerCase()}`
      : null;

  const { data: materials } = !isFilm
    ? await supabase
        .from("materials")
        .select("id, title, file_url, category")
        .eq("product_id", id)
        .is("scene_id", null)
        .order("uploaded_at", { ascending: false })
    : { data: null };

  const status = productStatus(product);
  const TypeIcon = TYPE_ICON[product.type] ?? Film;

  return (
    // Задача-фікс "sticky bar not stuck, too narrow" — admin-course-page
    // (БЕЗ max-w-3xl) тепер корінь, а max-w-3xl/mx-auto переїхав на
    // ОКРЕМУ внутрішню обгортку нижче, що охоплює ВЕСЬ контент, КРІМ бару.
    // Причина: (1) CourseStickyActions раніше сидів УСЕРЕДИНІ max-w-3xl-
    // колонки — сам бар рендерився вузьким (ширина колонки, не всієї
    // кремової панелі), звідси "Переглянути як студент" переносився в
    // два рядки, а остання пілюля вилазила за край. (2) бар також сидів
    // УСЕРЕДИНІ internal "flex flex-col gap-6 pb-[94px]" дива, що огортав
    // ЛИШЕ три DELF-картки (не всю сторінку) — position:sticky може
    // "прилипнути" лише в МЕЖАХ висоти свого БЕЗПОСЕРЕДНЬОГО батька, а не
    // будь-якого скрол-предка далі вгору по дереву; той батько мав висоту
    // "3 картки + бар" (коротше за viewport), тож барові нікуди було
    // "подорожувати" — він просто лежав у звичайному потоці одразу під
    // останньою карткою ("сидить у кінці контенту"), а не прилипав до
    // низу кремової панелі під час скролу. Тепер бар — прямий нащадок
    // admin-course-page (той самий рівень, що вже в tests/[testNumber]/
    // page.tsx, де цього бага нема), чий контент-бокс охоплює всю
    // сторінку — достатньо високий батько, щоб sticky реально спрацював.
    <div className="admin-course-page">
      {/* Задача "wider DELF constructor on desktop" — ширша колонка (1120px
          + 32px padding, lg+) ЛИШЕ для DELF (!isFilm): кінострінки/сцени
          мусять лишитись БЕЗ ЗМІН (задача явно це вимагає), а ця картка-
          форма "Основна інформація" спільна для film/DELF (один і той
          самий JSX нижче), тож ширшає лише САМА колонка-обгортка, не код
          усередині — за замовчуванням (<lg чи film) рівно max-w-3xl, як і
          раніше. */}
      <div className={`mx-auto flex w-full max-w-3xl flex-col ${!isFilm ? "lg:max-w-[1120px] lg:px-8" : ""}`}>
      {/* Задача-редизайн "approved design" — заголовок тепер лише назва
          курсу + золота риска (PageHeader без titleBadge/subtitle/actions:
          рівно той самий вигляд, що й будь-яка інша сторінка кабінету з
          голим title). Тип курсу й статус переїхали в окремий рядок
          пілюль нижче риски (mt-4 = 16px — те саме "underline margin
          ...16px" знизу, бо сама риска, спільна для всього /cabinet,
          margin-bottom:0 і лишається незмінною для решти сторінок). */}
      <PageHeader title={product.title} />

      <div className="mt-4 flex flex-wrap items-center gap-[10px]">
        <span className={TYPE_PILL}>
          <TypeIcon size={16} strokeWidth={2.2} aria-hidden="true" />
          {TYPE_LABEL[product.type] ?? product.type}
        </span>
        <span className={STATUS_PILL}>
          <span className={`h-[9px] w-[9px] shrink-0 rounded-full ${STATUS_DOT_CLASS[status]}`} aria-hidden="true" />
          {STATUS_PILL_LABEL[status]}
        </span>
      </div>

      {/* Один рядок, ніколи не в стовпчик (задача) — overflow-x-auto
          замість flex-wrap: на вузьких екранах пілюлі скролляться
          горизонтально, не переносяться одна під одну. mt-5 = 20px
          (задача "action buttons stay... with margin-top 20px").
          Задача-редизайн "fixed bottom pill bar" — лише для film: DELF
          переносить Переглянути як студент/публікацію/архівування в
          CourseStickyActions (sticky bottom bar), той самий принцип, що
          TestStickyActions на сторінці тесту. */}
      {isFilm && (
        <div className="mt-5 flex items-center gap-2 overflow-x-auto">
          <form action={startStudentPreview.bind(null, product.id, undefined)}>
            <SubmitButton pendingChildren="..." className={ACTION_PILL_INDIGO}>
              <Eye size={16} />
              Переглянути як студент
            </SubmitButton>
          </form>
          <form action={togglePublish.bind(null, product.id, !product.is_published)}>
            <SubmitButton
              pendingChildren="..."
              className={product.is_published ? ACTION_PILL_RED : ACTION_PILL_GREEN}
            >
              {product.is_published ? <EyeOff size={16} /> : <CloudUpload size={16} />}
              {product.is_published ? "Зняти з публікації" : "Опублікувати"}
            </SubmitButton>
          </form>
          <form action={toggleArchive.bind(null, product.id, !product.archived_at)}>
            <SubmitButton
              pendingChildren="..."
              className={product.archived_at ? ACTION_PILL_INDIGO : ACTION_PILL_GOLD}
            >
              {product.archived_at ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              {product.archived_at ? "Відновити" : "Архівувати"}
            </SubmitButton>
          </form>
          {product.archived_at && (
            <ConfirmForm
              action={deleteProductPermanently.bind(null, product.id)}
              message="Курс і весь вміст (сцени, тести, матеріали, завдання) буде видалено назавжди. Це незворотно. Ви впевнені?"
            >
              <SubmitButton
                pendingChildren="..."
                className={`inline-flex items-center gap-1.5 ${BUTTON_DANGER}`}
              >
                <Trash2 size={16} />
                Видалити назавжди
              </SubmitButton>
            </ConfirmForm>
          )}
        </div>
      )}

      {/* DELF — "Видалити назавжди" не ввійшов у список пілюль нижнього
          бару (задача дає рівно 4: До списку курсів/Переглянути як
          студент/публікація/архівування), лишається тут, коли курс
          архівовано, той самий action/підтвердження, що й для film. */}
      {!isFilm && product.archived_at && (
        <div className="mt-5">
          <ConfirmForm
            action={deleteProductPermanently.bind(null, product.id)}
            message="Курс і весь вміст (сцени, тести, матеріали, завдання) буде видалено назавжди. Це незворотно. Ви впевнені?"
          >
            <SubmitButton
              pendingChildren="..."
              className={`inline-flex items-center gap-1.5 ${BUTTON_DANGER}`}
            >
              <Trash2 size={16} />
              Видалити назавжди
            </SubmitButton>
          </ConfirmForm>
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {/* Задача-фікс "unify the three different save buttons" — <form>
          (саме SaveForm.className, не внутрішній wrapper) лишається
          flex flex-col, АЛЕ БЕЗ gap тут: з gap-3 на самому <form>
          внутрішній action-bar SaveForm (mt-4 mb-6, save-form.tsx) теж
          потрапляв у цей gap як другий flex-дочірній елемент — 12px
          (gap) + 16px (його власний mt-4) = 28px над кнопкою замість
          16px. gap-3 переїхав на НОВИЙ внутрішній wrapper нижче (картка/
          LevelUiLangFields/FilmMetadataFields) — form і далі flex (блокує
          collapse-through для mb-6 action-bar, як і раніше), просто без
          ВЛАСНОГО gap, тож дочірніх елементів (wrapper, action-bar) рівно
          2, і дистанція між ними — ЛИШЕ mt-4 action-bar-а, 16px. */}
      <SaveForm action={updateProduct.bind(null, product.id)} className="mt-4 flex min-w-0 flex-col" saveVariant="pill">
        <div className="flex min-w-0 flex-col gap-3">
        {/* Задача "merge cards" — "Ціна та обкладинка" злита в "Основна
            інформація" (обидві й так були в ОДНІЙ SaveForm/updateProduct —
            один save-хендлер, без окремого dirty-стану/кнопки, тож злиття
            карток — лише переставлення JSX, жодної зміни поведінки
            збереження). Порядок полів для фільму: Назва, Ціна (грн),
            Обкладинка — "Опис" прибраний (задача "remove the Опис field"),
            бо студентська сторінка фільму (/cabinet/library/[productId])
            його вже ніде не показує (лише internal fallback у
            resolveFilmSynopsis, не видимий студенту напряму). DELF —
            навпаки, "Опис" студент БАЧИТЬ напряму (/courses/[productId]/
            page.tsx, DELF-гілка) і в каруселі "Нове в бібліотеці"
            (library-carousel.tsx) — лишається, одразу під "Назва", той
            самий порядок, що й раніше. Сервер (actions.ts) пише
            description лише коли формда його й справді містить
            (formData.has) — для фільму поля нема у формі взагалі, тож
            прибирання ніколи не стирає вже збережений текст. */}
        <div className="cabinet-card flex flex-col gap-3 p-5">
          <CardTitle>Основна інформація</CardTitle>
          <div className="flex flex-col gap-1">
            <label className="field-label">Назва</label>
            <input
              name="title"
              defaultValue={product.title}
              required
              className={`${INPUT_BORDER} px-3 py-2`}
            />
          </div>
          {!isFilm && (
            <div className="flex flex-col gap-1">
              <label className="field-label">Опис</label>
              <textarea
                name="description"
                defaultValue={product.description ?? ""}
                rows={3}
                className={`${INPUT_BORDER} px-3 py-2`}
              />
            </div>
          )}
          {/* Задача "wider DELF constructor" — короткі однорядкові поля
              (ціна; місце для ще одного поля в майбутньому) у 2 колонки,
              lg+, ЛИШЕ для DELF (той самий !isFilm-гейт, що й ширина
              колонки вище) — media query сама по собі не зважає на
              ширину предка, тож без цього гейту film теж отримав би
              вузьке поле ціни в половину рядка, не лише DELF. */}
          <div className={!isFilm ? "lg:grid lg:grid-cols-2 lg:gap-4" : ""}>
            <div className="flex flex-col gap-1">
              <label className="field-label">Ціна (грн)</label>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                defaultValue={product.price}
                className={`${INPUT_BORDER} px-3 py-2`}
              />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label className="field-label">Основна, 4:3</label>
            <p className="min-w-0 break-words text-[12.5px] text-[#6B6890]">
              Розмір: 1600×1200 (4:3). Напис і головне — по центру. Формат WebP або JPEG, до 300–400 КБ.
            </p>
            <CoverFocusField
              initialCoverUrl={product.cover_image_url ?? null}
              initialFocusX={product.cover_focus_x ?? 50}
              initialFocusY={product.cover_focus_y ?? 50}
            />
          </div>
          {/* Задача "add an optional second, wide course cover" — та сама
              CoverFocusField, переюзана вдруге з іншими назвами полів
              (cover_wide_url/cover_wide_file_url/cover_wide_focus_x/y,
              actions.ts) і своїм набором пропорцій: головний прев'ю-кадр
              2.5:1 (mainAspectRatio), міні-прев'ю — РЕАЛЬНІ кадрування
              трьох місць, де широка обкладинка тепер застосовується
              (library-view.tsx/library-carousel.tsx/continue-card.tsx).
              allowRemove — "Прибрати" очищає cover_wide_url до null
              (resolveCoverWideUrl на сервері), без окремої серверної дії
              видалення. */}
          <div className="flex min-w-0 flex-col gap-1">
            <label className="field-label">Широка, 2.5:1 (необов&apos;язково)</label>
            <p className="min-w-0 break-words text-[12.5px] text-[#6B6890]">
              Розмір: 1600×640 (2.5:1). Напис і головне — у середніх 70% по ширині й 80% по висоті.
              Формат WebP або JPEG, до 300–400 КБ.
            </p>
            <CoverFocusField
              initialCoverUrl={product.cover_wide_url ?? null}
              initialFocusX={product.cover_wide_focus_x ?? 50}
              initialFocusY={product.cover_wide_focus_y ?? 50}
              urlFieldName="cover_wide_url"
              uploadFieldName="cover_wide_file_url"
              focusXFieldName="cover_wide_focus_x"
              focusYFieldName="cover_wide_focus_y"
              allowRemove
              mainAspectRatio={5 / 2}
              cropPreviewTiles={[
                { label: "Бібліотека", ratio: LIBRARY_CARD_PREVIEW_RATIO },
                { label: "Карусель", ratio: CAROUSEL_SLIDE_PREVIEW_RATIO },
                { label: "Продовжити", ratio: CONTINUE_CARD_PREVIEW_RATIO },
              ]}
            />
            <p className="min-w-0 break-words text-[12.5px] text-[#6B6890]">
              Широка — для каруселі, «Продовжити» і сітки. Якщо її немає, береться основна.
            </p>
          </div>
          <InlineSaveButton />
        </div>

        <LevelUiLangFields
          type={product.type}
          initialLevels={product.levels ?? []}
          initialUiLang={product.ui_lang ?? "uk"}
          initialDelfLevel={product.level ?? null}
        />

        {/* Метадані фільму — лише для type="film" (аудиторія/теги/жанри/
            рік/синопсис мають сенс лише на студентській сторінці фільму,
            /cabinet/library/[productId]; DELF-курси її не мають). Та
            сама SaveForm/updateProduct, що решта полів вище — одна
            дія на submit, тож збереження інших полів ніколи не стирає
            ці (і навпаки): forma завжди шле ВСІ поля разом. */}
        {product.type === "film" && (
          <FilmMetadataFields
            initialAudience={product.audience ?? []}
            initialSpecialTags={product.special_tags ?? []}
            initialGenres={product.genres ?? []}
            initialReleaseYear={product.release_year ?? null}
            initialSynopsisUk={product.synopsis_uk ?? null}
            initialSynopsisFr={product.synopsis_fr ?? null}
            initialSynopsisEn={product.synopsis_en ?? null}
          />
        )}
        </div>
      </SaveForm>

      {/* Фон сцен курсу — лише для фільмів (сцени, і отже студентська
          сторінка сцени з цим фоном, існують тільки для type="film",
          DELF-курси показують задачі тестів, не сцени). Окрема SaveForm
          від основної вище (actions.ts, updateProductBackground) — та сама
          причина поділу, що вже для title/video/dialogue сцени: власна
          валідація й збереження, незалежні одна від одної.

          Задача-фікс "unify the three different save buttons" — БЕЗ
          gap/margin-top на самому <form> тут (було "mt-3 flex flex-col
          gap-3" — gap-3 додавав 12px над кнопкою ПОВЕРХ її власного mt-4,
          mt-3 додавав ще 12px над попередньою формою ПОВЕРХ її власного
          contained mb-6=24px, разом 24+12=36px замість 24): лишається
          лише "flex flex-col" (блокує collapse-through для mb-6
          попереднього/цього action-bar, як і раніше), один-єдиний
          дочірній елемент (картка) + action-bar SaveForm — рівно mt-4=
          16px між ними; margin-top форми відносно попередньої (0, не
          задано) + попередньої contained mb-6=24px = 24px total, як
          просить задача. */}
      {isFilm && (
        <SaveForm
          action={updateProductBackground.bind(null, product.id)}
          className="flex flex-col"
          saveVariant="pill"
        >
          <div className="cabinet-card flex flex-col gap-3 p-5">
            <CardTitle>Фон сцен курсу</CardTitle>
            <div className="flex flex-col gap-1">
              <label className="field-label">Фон для комп&apos;ютера</label>
              <BackgroundImageField
                name="background_desktop_url"
                defaultValue={product.background_desktop_url ?? ""}
                helperText="Для комп'ютера: 2560 × 1440 px, WebP або JPG, до ~500 КБ. Деталі по боках, центр спокійний."
                thumbClassName="h-20 w-36"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="field-label">Банер для телефона/планшета</label>
              <BackgroundImageField
                name="background_mobile_url"
                defaultValue={product.background_mobile_url ?? ""}
                helperText="Для телефона й планшета стоячи: 1080 × 1350 px. Внизу плавно переходить у колір заливки."
                thumbClassName="h-24 w-20"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="field-label">Колір заливки</label>
              <FillColorField
                name="background_fill_color"
                defaultValue={product.background_fill_color ?? ""}
              />
              <p className={HINT_TEXT}>Суцільний колір — фон там, де нема картинки (чи взагалі без неї).</p>
            </div>
          </div>
        </SaveForm>
      )}

      {isFilm ? (
        // Задача-редизайн "scenes as a tile grid" — mt-[10px] тут, а НЕ
        // mt-6 (24px): власна дія кнопка форми вище (SaveForm "Фон сцен
        // курсу") вже дає mb-6 (24px, її власний нижній бар, save-form.tsx)
        // — ЦЕЙ form сам display:flex (className="...flex flex-col..."),
        // тож margin останнього внутрішнього елемента НЕ просочується
        // через його межу (flex блокує collapse-through), а сам form не
        // має власного margin-bottom — отже видимий проміжок = 24 (form's
        // mb-6) + це mt. 24+10=34px, як просить задача ("about 34px").
        <section className="mt-[10px]">
          <div className="flex items-center gap-2">
            <h2 className="text-[28px] font-extrabold text-[#1A1747]">Сцени</h2>
            <span className="inline-flex items-center rounded-full bg-[#EEEDFB] px-[11px] py-[3px] text-[14px] font-extrabold text-[#2E2A9A]">
              {scenes?.length ?? 0}
            </span>
          </div>
          <div
            className="mt-[9px] h-[5px] w-[56px] rounded-[3px]"
            style={{ background: "linear-gradient(90deg, #E8CC7A, #D9B95E)" }}
          />

          <div className="mt-[18px]">
            <SceneDragList
              key={scenes?.map((s) => s.id).join(",") ?? ""}
              productId={product.id}
              initialScenes={scenes ?? []}
            />
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-6 pb-[94px]">
          <section id="tests" className={DELF_SECTION_CARD_CLASS}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Тести</CardTitle>
              <div className="flex items-center gap-2">
                <GoToTestForm productId={product.id} />
                {nextFreeTestNumber && (
                  <Link
                    href={`/admin/courses/${product.id}/tests/${nextFreeTestNumber}`}
                    className={BUTTON_SECONDARY}
                  >
                    + Новий тест ({nextFreeTestNumber})
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10">
              {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => {
                const exists = testNumbers.includes(n);
                const published = publishedTestNumbers.has(n);
                const taskCount = taskCountByTest.get(n) ?? 0;
                const groupCount = groupCountByTest.get(n) ?? 0;
                const tileStatus: TestTileStatus = !exists ? "empty" : published ? "published" : "draft";
                return (
                  <Link
                    key={n}
                    href={`/admin/courses/${product.id}/tests/${n}`}
                    title={
                      !exists
                        ? `Тест ${n} — ще не створено`
                        : `Тест ${n} — ${taskCount} задач${groupCount > 0 ? `, ${groupCount} блоків` : ""} (${published ? "опубліковано" : "чернетка"})`
                    }
                    className={`flex aspect-square items-center justify-center rounded-[14px] text-sm font-bold transition-opacity hover:opacity-90 ${testTileClass(tileStatus)}`}
                  >
                    {n}
                  </Link>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#7a789a]">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm" style={{ background: "linear-gradient(160deg,#4b46da,#2f2c6b)" }} /> Опубліковано
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm" style={{ background: "linear-gradient(160deg,#f3d98b,#d9b765)" }} /> Чернетка
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-[#d9b765] bg-[#fffdf7]" /> Заблоковано (ще не відкрито)
              </span>
            </div>
          </section>

          {/* Examens blancs (0082_delf_exam_blanc_kind.sql) — 5 окремих
              повних симуляцій іспиту, НЕ частина сітки з 30 тестів вище
              (задача "separate from the 30 tests"): власна фіксована сітка
              з 5 карток, той самий редактор (tests/[testNumber]/page.tsx,
              ?kind=examen_blanc), статус "порожній/чернетка/опубліковано"
              замість "заблоковано" звичайних тестів — тут завжди можна
              відкрити картку й почати наповнювати, немає концепції
              "заблоковано" для вчительки. */}
          <section id="examens-blancs" className={DELF_SECTION_CARD_CLASS}>
            <CardTitle>Examens blancs</CardTitle>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {Array.from({ length: TOTAL_EXAMENS_BLANCS }, (_, i) => i + 1).map((n) => {
                const exists = examenTestNumbers.has(n);
                const published = publishedExamenNumbers.has(n);
                const statusLabel = !exists ? "порожній" : published ? "опубліковано" : "чернетка";
                const tileStatus: TestTileStatus = !exists ? "empty" : published ? "published" : "draft";
                return (
                  <Link
                    key={n}
                    href={`/admin/courses/${product.id}/tests/${n}?kind=examen_blanc`}
                    title={`Examen blanc № ${n} — ${statusLabel}`}
                    className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[14px] text-sm font-bold transition-opacity hover:opacity-90 ${testTileClass(tileStatus)}`}
                  >
                    <span>№ {n}</span>
                    <span className="text-[11px] font-normal opacity-90">{statusLabel}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Пробний тест (0084_delf_trial_test.sql) — задача "free trial
              test, opened by a link, without purchase": той самий стиль
              картки, що Examens blancs вище, але ОДИН елемент (не сітка),
              + посилання на публічну /try/-сторінку для копіювання
              студенту. Рівень курсу невідомий ("A1"/"A2"/"B1"/"B2" чи null)
              — без нього /try/delf-* шлях не визначений, картка тоді лише
              пояснює чому. */}
          <section id="trial-test" className={DELF_SECTION_CARD_CLASS}>
            <CardTitle>Пробний тест</CardTitle>

            {!trialLevelSlug ? (
              <p className="mt-3 text-sm text-[#7a789a]">
                Рівень курсу не вказано (A1/A2/B1/B2) — публічне посилання на пробний тест недоступне.
              </p>
            ) : (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span
                  className={`flex items-center gap-1.5 rounded-[14px] px-3 py-2 text-sm font-bold ${testTileClass(
                    !trialExists ? "empty" : trialPublished ? "published" : "draft"
                  )}`}
                >
                  {!trialExists ? "порожній" : trialPublished ? "опубліковано" : "чернетка"}
                </span>
                <Link
                  href={`/admin/courses/${product.id}/tests/${trialTestNumber}?kind=trial`}
                  className={BUTTON_SECONDARY}
                >
                  Відкрити
                </Link>
                <CopyTrialLinkButton path={`/try/${trialLevelSlug}`} />
              </div>
            )}
          </section>

          <section id="materials" className={DELF_SECTION_CARD_CLASS}>
            <CardTitle>Матеріали</CardTitle>

            <div className="mt-4 flex flex-col gap-5">
              {MATERIAL_CATEGORY_ORDER.map((category) => {
                const list = (materials ?? []).filter((m) => m.category === category);
                return (
                  <div key={category}>
                    <div className="flex items-center gap-2">
                      <p className={`${FIELD_LABEL_CLASS} !my-0 flex-1`}>{MATERIAL_CATEGORY_LABELS[category]}</p>
                      <Link
                        href={`/admin/courses/${product.id}/materials/new?category=${category}`}
                        className={INDIGO_CHIP_CLASS}
                      >
                        + Додати
                      </Link>
                    </div>

                    {list.length === 0 ? (
                      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Тут поки порожньо.</p>
                    ) : (
                      <ul className="mt-2 flex flex-col gap-2">
                        {list.map((m) => (
                          <li
                            key={m.id}
                            className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800"
                          >
                            <Link
                              href={`/admin/courses/${product.id}/materials/${m.id}`}
                              className="block font-medium hover:underline"
                            >
                              {m.title || m.file_url || "Без назви"}
                            </Link>
                            <div className="flex items-center gap-1">
                              <Link
                                href={`/admin/courses/${product.id}/materials/${m.id}/copy`}
                                aria-label="Копіювати матеріал"
                                title="Копіювати"
                                className={ICON_BTN_CLASS}
                              >
                                <Copy size={16} strokeWidth={2.2} />
                              </Link>
                              <form action={deleteMaterial.bind(null, m.id, product.id)}>
                                <SubmitButton
                                  pendingChildren="…"
                                  aria-label="Видалити матеріал"
                                  title="Видалити"
                                  className={ICON_BTN_DANGER_CLASS}
                                >
                                  <Trash2 size={16} strokeWidth={2.2} />
                                </SubmitButton>
                              </form>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}

              {(() => {
                const uncategorized = (materials ?? []).filter((m) => !isMaterialCategory(m.category));
                if (uncategorized.length === 0) return null;
                return (
                  <div>
                    <p className={`${FIELD_LABEL_CLASS} !my-0`}>Без категорії</p>
                    <ul className="mt-2 flex flex-col gap-2">
                      {uncategorized.map((m) => (
                        <li
                          key={m.id}
                          className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-3 shadow-sm dark:border-neutral-700 dark:bg-neutral-800"
                        >
                          <Link
                            href={`/admin/courses/${product.id}/materials/${m.id}`}
                            className="block font-medium hover:underline"
                          >
                            {m.title || m.file_url || "Без назви"}
                          </Link>
                          <div className="flex items-center gap-1">
                            <Link
                              href={`/admin/courses/${product.id}/materials/${m.id}/copy`}
                              aria-label="Копіювати матеріал"
                              title="Копіювати"
                              className={ICON_BTN_CLASS}
                            >
                              <Copy size={16} strokeWidth={2.2} />
                            </Link>
                            <form action={deleteMaterial.bind(null, m.id, product.id)}>
                              <SubmitButton
                                pendingChildren="…"
                                aria-label="Видалити матеріал"
                                title="Видалити"
                                className={ICON_BTN_DANGER_CLASS}
                              >
                                <Trash2 size={16} strokeWidth={2.2} />
                              </SubmitButton>
                            </form>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
            </div>
          </section>
        </div>
      )}
      </div>

      {!isFilm && (
        <CourseStickyActions
          productId={product.id}
          isPublished={product.is_published}
          isArchived={!!product.archived_at}
        />
      )}
    </div>
  );
}

"use client";

import { createContext, useContext, useId, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, Save, Trash2 } from "lucide-react";
import { SubmitButton } from "./submit-button";
import type { ActionState } from "@/lib/action-state";
import { useStudentPreview } from "@/lib/use-student-preview";
import { BUTTON_PRIMARY_LG, BUTTON_SECONDARY_LG, BUTTON_PREVIEW } from "@/lib/button-styles";
import { BREADCRUMB_LINK } from "@/lib/typography-styles";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { confirmMessageForTaskConfig } from "@/lib/exercises/task-validation";
import { buildTaskConfig } from "@/lib/exercises/task-config-builder";
import { matchingLimitsBlockMessage } from "@/lib/exercises/matching-limits";
// Задача "unify the three different save buttons" (курс-конструктор,
// admin/courses/[id]/**) — ЄДИНЕ джерело стилю для saveVariant="pill"
// нижче, той самий клас, що inline-save-button.tsx імпортує напряму.
// Шлях під конкретний route-сегмент (не під /lib) — так попросила задача
// ("use the single shared style source that already exists... so there
// is exactly one definition"), а не переносити його. saveVariant="pill"
// — ОПЦІЙНЕ значення (за замовчуванням "button", як і раніше) — жоден
// інший виклик SaveForm поза /admin/courses/[id]/** його не передає, тож
// цей імпорт лише ДОДАЄ вибір, не чіпає вигляд жодної іншої сторінки.
import { SAVE_PILL_CLASS } from "@/app/admin/courses/[id]/save-pill-style";

// Задача "save button inside the card" (курс-редактор) — дозволяє
// ДОДАТКОВІЙ кнопці десь усередині children (напр. InlineSaveButton,
// admin/courses/[id]/**) читати pending/showSaved/error/підписи ТІЄЇ Ж
// форми, не дублюючи стан: ця кнопка — звичайний type=submit усередині
// того самого <form> (нижче), сабміт і так іде через той самий
// onSubmit/handleSubmit — контекст лише для СИНХРОННОГО відображення
// (задизейблити під час сабміту, показати те саме "Збережено"/помилку).
// Дефолт (поза Provider) — нейтральний: будь-який майбутній виклик
// useSaveFormStatus() поза SaveForm просто бачить "нічого не відбувається",
// а не падає.
type SaveFormStatus = {
  pending: boolean;
  showSaved: boolean;
  error: string | null;
  saveLabel: string;
  savedLabel: string;
};
const SaveFormStatusContext = createContext<SaveFormStatus>({
  pending: false,
  showSaved: false,
  error: null,
  saveLabel: "Зберегти",
  savedLabel: "Збережено ✓",
});
export function useSaveFormStatus(): SaveFormStatus {
  return useContext(SaveFormStatusContext);
}

// Навмисно onSubmit + прямий виклик дії, а НЕ <form action={formAction}>
// (useActionState) — React 19 скидає ВСІ поля форми нативним form.reset()
// при кожному сабміті САМЕ через <form action>-інтеграцію (extractEvents$1
// у react-dom: автоматичний reset прив'язаний до native "submit" на формі,
// чий action-проп — функція). Пряма виклик дії тут узагалі не проходить
// через цей код, тож reset ніколи не відбувається — ані для контрольованих
// полів (напр. Vrai/Faux select), ані для неконтрольованих (defaultValue
// інструкцій), без потреби в reset-listener/queueMicrotask на кожному полі.
export function SaveForm({
  action,
  children,
  className,
  id,
  saveLabel = "Зберегти",
  saveVariant = "button",
  saveButtonStyle = "primary",
  savedLabel = "Збережено ✓",
  sticky = false,
  backLink,
  previewLink,
  validateBeforeSubmit,
  hideActionBar = false,
  actionBarVariant = "default",
  deleteAction,
  deleteLabel = "Видалити завдання",
  deleteConfirmMessage = "Видалити завдання? Дію не можна скасувати.",
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  // Опційна перевірка ПЕРЕД сабмітом, "confirm або продовжуй" — рядок-
  // прапорець (не функція-проп), бо сторінки, що рендерять SaveForm, самі
  // є серверними компонентами: функцію з них у клієнтський SaveForm не
  // передати через межу Server/Client. "task-config" — єдиний наразі
  // варіант (редагування завдання, task-validation.ts); значення обране
  // рядком, а не булевим прапорцем, щоб додати інші перевірки тим самим
  // способом пізніше, без нової властивості.
  validateBeforeSubmit?: "task-config";
  // Потрібен зовнішнім кнопкам поза формою (напр. глобальне "Зберегти все"
  // на сторінці сцени), щоб знайти форму через document.getElementById і
  // викликати requestSubmit() — форма сабмітить через onSubmit нижче
  // незалежно від того, як саме викликаний submit.
  id?: string;
  saveLabel?: string;
  // "link" — для швидких компактних форм (напр. додавання посилання сцени),
  // де важка залита кнопка виглядає непропорційно поруч із рядком полів.
  // "pill" — задача "unify the three different save buttons" (курс-
  // конструктор, admin/courses/[id]/**): ЄДИНИЙ indigo-градієнт-пілюля-
  // стиль (SAVE_PILL_CLASS, save-pill-style.ts) + іконка Save зліва,
  // замість BUTTON_PRIMARY_LG/BUTTON_SECONDARY_LG нижче. Жоден виклик
  // SaveForm поза тим route не передає "pill" — для решти сайту
  // saveVariant і далі лише "button"|"link", нуль змін.
  saveVariant?: "button" | "link" | "pill";
  // "secondary" — коли ЦЯ кнопка вже не головна дія на сторінці (напр.
  // окремі "Зберегти" в блоках сцени, тепер другорядні поряд із закріпленою
  // "Зберегти все"). Стосується лише saveVariant === "button" — "link"/
  // "pill" і так не залиті цим перемикачем.
  saveButtonStyle?: "primary" | "secondary";
  savedLabel?: string;
  // За замовчуванням false — вмикати лише для довгих форм (напр. редагування
  // завдання), де інакше довелось би прокручувати аж донизу заради кнопки.
  // Для коротких форм (назва сцени, посилання тощо) стікі-бар був би зайвим.
  sticky?: boolean;
  // Дублікат навігаційного посилання "Назад" (уже є вгорі сторінки) — у
  // тій самій sticky-панелі, щоб не скролити вгору для довгих форм.
  // Дизейблиться, поки є незбережені зміни/сабміт триває.
  backLink?: { href: string; label: string };
  // "Переглянути в режимі учня" — нова вкладка з реальною студентською
  // сторінкою. Плоскі серіалізовані дані (не render-prop/closure) — SaveForm
  // рендериться з серверного page.tsx, а функції неможливо передати через
  // межу Server -> Client Component.
  previewLink?: { productId: string; href: string };
  // Задача "merge the two top cards into one" (сторінка сцени) — коли ЦЯ
  // форма лише одна з кількох, об'єднаних під ОДНУ зовнішню кнопку
  // (SceneBasicInfoSave: scene-title-form + scene-thumbnail-form), її
  // власний нижній бар (кнопка/saved/error) був би другою видимою кнопкою
  // поряд із зовнішньою — приховує САМЕ цей бар, контекст (pending/
  // showSaved/error для useSaveFormStatus) і сам сабміт через
  // requestSubmit()/подію "saveform:done" лишаються працювати як і раніше.
  // За замовчуванням false — жоден інший виклик SaveForm на сайті його не
  // передає, нуль змін для решти форм.
  hideActionBar?: boolean;
  // Задача "Task editor sticky bar" — "flush" замінює стандартний нижній
  // бар (mt-4 mb-6 sticky bottom-0 ...) на той самий flush-sticky шар, що
  // сторінка сцени (STICKY_BAR_CLASS/--admin-panel-pb-компенсація,
  // scene-edit-styles.ts): контурні пілюлі Назад/Переглянути (замість
  // BREADCRUMB_LINK/BUTTON_PREVIEW), текст "Зберегти" циклується
  // pending/saved усередині самої кнопки (без окремого <span>), container
  // query згортає Назад/Переглянути в іконки-пілюлі <640px контейнера
  // (.task-sticky-bar, globals.css). За замовчуванням "default" — жоден
  // інший виклик SaveForm його не передає, нуль змін для решти форм.
  actionBarVariant?: "default" | "flush";
  // Задача "Move Видалити завдання into the sticky bar" — ЛИШЕ коли
  // actionBarVariant="flush": окрема <form action={deleteAction}> рядком
  // у тому самому .task-sticky-bar, margin-left:auto від Переглянути —
  // СУСІДНЯ з формою полів (не вкладена в неї, форми не можуть
  // вкладатись одна в одну), валідний HTML, той самий механізм, що
  // Save-кнопка (form={formId} ззовні). window.confirm перед сабмітом —
  // той самий принцип, що вже ConfirmForm (confirm-form.tsx), інлайн
  // тут, щоб не тягнути ще один клієнтський компонент заради одного
  // onSubmit. undefined — кнопку взагалі не рендеримо (жоден інший
  // виклик SaveForm її не передає).
  deleteAction?: React.ComponentProps<"form">["action"];
  deleteLabel?: string;
  deleteConfirmMessage?: string;
}) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [showSaved, setShowSaved] = useState(false);
  // Жодне поле форми зараз не позначає себе як "змінене" — універсальний
  // спосіб дізнатись про це для БУДЬ-ЯКОГО поля (контрольованого чи ні,
  // без потреби чіпати кожне окремо) — делегування onChange з самої форми:
  // будь-яка зміна будь-якого input/select/textarea всередині випливає сюди.
  const [dirty, setDirty] = useState(false);
  // Хук викликається безумовно (правило хуків) навіть коли previewLink нема —
  // порожні рядки нешкідливі, бо кнопка нижче тоді просто не рендериться.
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(
    previewLink?.productId ?? "",
    previewLink?.href ?? ""
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const formData = new FormData(formEl);
    // Жорсткий блок (без можливості "Зберегти все одно") — задача "limit
    // word and card length (13/30), block saving of too-long items": не
    // підв'язано до validateBeforeSubmit (matching_pairs/type є в FormData
    // лише коли форма реально редагує задачу типу matching, перевірка сама
    // по собі безпечна для будь-якої іншої SaveForm на сайті).
    const blockMessage = matchingLimitsBlockMessage(formData);
    if (blockMessage) {
      window.alert(blockMessage);
      return;
    }
    if (validateBeforeSubmit === "task-config") {
      const message = confirmMessageForTaskConfig(formData, buildTaskConfig);
      if (message && !window.confirm(message)) return;
    }
    startTransition(async () => {
      const result = await action(state, formData);
      setState(result);
      if (result?.ok) {
        setShowSaved(true);
        setDirty(false);
        setTimeout(() => setShowSaved(false), 1500);
      }
      // Подія на самій формі — зовнішнім кнопкам, що тригернули requestSubmit()
      // (напр. глобальне "Зберегти все"/SceneBasicInfoSave на сторінці сцени),
      // більше нема як дізнатись, коли САМЕ ця форма завершила свій запит:
      // requestSubmit() лише синхронно диспетчерить "submit", уся async-робота
      // тут, усередині. error у detail — щоб той самий зовнішній виклик міг
      // показати РЕАЛЬНИЙ текст помилки (напр. SceneBasicInfoSave, коли
      // власний action-bar форми приховано через hideActionBar).
      formEl.dispatchEvent(
        new CustomEvent("saveform:done", { detail: { ok: result?.ok ?? false, error: result?.error } })
      );
    });
  }

  const disabled = dirty || pending;
  const isFlush = actionBarVariant === "flush";
  // useId() лише як запасний варіант — коли викликач уже передав id= (напр.
  // для зовнішнього requestSubmit(), SceneStickyActions тощо), саме ВІН
  // лишається id форми, щоб не зламати той наявний сценарій.
  const generatedId = useId();
  const formId = id ?? generatedId;

  if (isFlush) {
    return (
      <>
        <form
          id={formId}
          onSubmit={handleSubmit}
          onChange={() => setDirty(true)}
          className={className}
          style={{ paddingBottom: 0 }}
        >
          <SaveFormStatusContext.Provider
            value={{ pending, showSaved, error: state?.error ?? null, saveLabel, savedLabel }}
          >
            <div className="pb-6">{children}</div>
          </SaveFormStatusContext.Provider>
        </form>
        {!hideActionBar && (
          <>
            {state?.error && (
              <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                {state.error}
              </p>
            )}
            <div className={`task-sticky-bar ${Z_ACTION_BAR}`}>
              <button type="submit" form={formId} disabled={pending} className={SAVE_PILL_CLASS}>
                <Save size={18} strokeWidth={2.4} aria-hidden="true" />
                {pending ? "Зберігаю..." : showSaved ? savedLabel : saveLabel}
              </button>
              {backLink &&
                (disabled ? (
                  <span
                    className="task-sticky-outline-pill"
                    aria-disabled="true"
                    aria-label={backLink.label}
                    title={backLink.label}
                  >
                    <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
                    <span className="task-sticky-pill-label">{backLink.label}</span>
                  </span>
                ) : (
                  <Link
                    href={backLink.href}
                    className="task-sticky-outline-pill"
                    aria-label={backLink.label}
                    title={backLink.label}
                  >
                    <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
                    <span className="task-sticky-pill-label">{backLink.label}</span>
                  </Link>
                ))}
              {previewLink && (
                <button
                  type="button"
                  onClick={handlePreviewClick}
                  disabled={disabled || previewPending}
                  className="task-sticky-outline-pill"
                  aria-label="Переглянути в режимі учня"
                  title="Переглянути в режимі учня"
                >
                  <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
                  <span className="task-sticky-pill-label">Переглянути в режимі учня</span>
                </button>
              )}
              {deleteAction && (
                <form
                  action={deleteAction}
                  className="ml-auto"
                  onSubmit={(e) => {
                    if (!window.confirm(deleteConfirmMessage)) e.preventDefault();
                  }}
                >
                  <SubmitButton
                    pendingChildren="Видаляю..."
                    aria-label={deleteLabel}
                    title={deleteLabel}
                    className="task-sticky-outline-pill task-sticky-outline-pill--danger"
                  >
                    <Trash2 size={17} strokeWidth={2.2} aria-hidden="true" />
                    <span className="task-sticky-pill-label">{deleteLabel}</span>
                  </SubmitButton>
                </form>
              )}
            </div>
          </>
        )}
      </>
    );
  }

  return (
    <form
      id={id}
      onSubmit={handleSubmit}
      onChange={() => setDirty(true)}
      className={className}
    >
      <SaveFormStatusContext.Provider
        value={{ pending, showSaved, error: state?.error ?? null, saveLabel, savedLabel }}
      >
        {children}
      </SaveFormStatusContext.Provider>
      {!hideActionBar && (
      <div
        className={`mt-4 mb-6 flex items-center gap-3 ${
          sticky
            ? `sticky bottom-0 ${Z_ACTION_BAR} -mx-4 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-1px_3px_rgba(0,0,0,0.1)] dark:border-neutral-800 dark:bg-neutral-950`
            : ""
        }`}
      >
        <button
          type="submit"
          disabled={pending}
          className={
            saveVariant === "pill"
              ? SAVE_PILL_CLASS
              : saveVariant === "link"
                ? "self-start text-sm text-brand hover:underline disabled:opacity-50"
                : `self-start ${saveButtonStyle === "secondary" ? BUTTON_SECONDARY_LG : BUTTON_PRIMARY_LG}`
          }
        >
          {saveVariant === "pill" && <Save size={18} strokeWidth={2.4} aria-hidden="true" />}
          {pending ? "Зберігаю..." : saveLabel}
        </button>
        {backLink &&
          (disabled ? (
            <span className="text-sm text-neutral-400 dark:text-neutral-600">{backLink.label}</span>
          ) : (
            <Link href={backLink.href} className={BREADCRUMB_LINK}>
              {backLink.label}
            </Link>
          ))}
        {previewLink && (
          <button
            type="button"
            onClick={handlePreviewClick}
            disabled={disabled || previewPending}
            className={BUTTON_PREVIEW}
          >
            Переглянути в режимі учня
          </button>
        )}
        {showSaved && (
          <span className="text-sm font-medium text-green-600 dark:text-green-400">
            {savedLabel}
          </span>
        )}
        {state?.error && (
          <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>
        )}
      </div>
      )}
    </form>
  );
}

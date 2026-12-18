import type { DelfLevel } from "./evaluation-grids";
import type { ExamSection } from "./exam-structure";
import type { UiLang } from "../ui/product-lang";

// Детальний опис однієї навички DELF для модалки "Огляд іспиту" (задача
// "clickable section cards"). Кожне текстове поле — SkillLocalizedText, не
// голий рядок: заповнений лише "uk" зараз, fr/en дописуються пізніше в ЦЬОМУ
// ж файлі, без зміни форми даних чи коду модалки/карток (skillText нижче
// падає на uk, поки fr/en відсутні). Фіксовані підписи секцій і кнопок
// (перелічені в задачі окремо) ідуть через існуючий i18n (t()), НЕ через
// цей файл — тут лише сам контент.
export type SkillLocalizedText = {
  uk: string;
  fr?: string;
  en?: string;
};

export function skillText(text: SkillLocalizedText, lang: UiLang): string {
  return text[lang] ?? text.uk;
}

export type SkillFact = {
  value: SkillLocalizedText;
  label: SkillLocalizedText;
};

export type SkillDetailEntry = {
  // 3 або 4 плитки залежно від навички (рядок фактів ділить їх порівну).
  facts: SkillFact[];
  checks: SkillLocalizedText;
  // Кілька елементів — кожен у нумерованому золотому кружку; рівно один
  // елемент — звичайний абзац без кружка (рішення чисто у рендері
  // модалки, не тут).
  parts: SkillLocalizedText[];
  how: SkillLocalizedText;
  scoring: SkillLocalizedText;
  tip: SkillLocalizedText;
};

// ---- Спільні фрагменти (дослівно той самий текст у кількох навичках) ----
const CO_HOW: SkillLocalizedText = {
  uk: "Перед кожним документом є пауза, щоб прочитати питання. Відповідаєте під час прослуховування й після нього.",
};
const GENERIC_SCORING: SkillLocalizedText = {
  uk: "25 балів. Щоб скласти іспит, потрібно набрати щонайменше 5 з 25 у цій компетенції.",
};

const LABEL_TIME: SkillLocalizedText = { uk: "час" };
const LABEL_POINTS: SkillLocalizedText = { uk: "балів" };
const LABEL_FORMAT: SkillLocalizedText = { uk: "формат" };
// Лейбл плитки формату лише для CO/CE (QCM) — довший за решту лейблів
// навмисно (задача "small content change"), PE/PO лишаються на
// короткому LABEL_FORMAT вище без змін.
const LABEL_FORMAT_QCM: SkillLocalizedText = {
  uk: "запитання з декількома варіантами вибору",
  fr: "questions à choix multiples",
  en: "multiple-choice questions",
};
const LABEL_DOCS: SkillLocalizedText = { uk: "документів" };
const LABEL_EXERCISES: SkillLocalizedText = { uk: "вправи" };
const LABEL_TASKS: SkillLocalizedText = { uk: "завдання" };
const LABEL_PARTS_COUNT: SkillLocalizedText = { uk: "частини" };
const LABEL_TEXT_COUNT: SkillLocalizedText = { uk: "текст" };

const VALUE_POINTS_25: SkillLocalizedText = { uk: "25" };
// "QCM" — те саме скорочення в усіх трьох мовах, тому лише uk (skillText
// падає на нього для fr/en, той самий фолбек-принцип, що решта файлу).
const VALUE_FORMAT_MC: SkillLocalizedText = { uk: "QCM" };
const VALUE_FORMAT_TEXT: SkillLocalizedText = { uk: "Текст" };
const VALUE_FORMAT_ORAL: SkillLocalizedText = { uk: "Усно" };

function timeFact(value: string): SkillFact {
  return { value: { uk: value }, label: LABEL_TIME };
}
function pointsFact(): SkillFact {
  return { value: VALUE_POINTS_25, label: LABEL_POINTS };
}
function countFact(value: string, label: SkillLocalizedText): SkillFact {
  return { value: { uk: value }, label };
}
function formatFact(value: SkillLocalizedText, label: SkillLocalizedText = LABEL_FORMAT): SkillFact {
  return { value, label };
}

// ================================ A1 ================================
const A1_CO: SkillDetailEntry = {
  facts: [timeFact("≈20 хв"), pointsFact(), countFact("5", LABEL_DOCS), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте короткі повсякденні повідомлення: оголошення на вокзалі, у магазині, запис на автовідповідачі.",
  },
  parts: [
    { uk: "П'ять коротких документів, кожен до 3 хвилин." },
    { uk: "До кожного кілька питань: потрібно вибрати одну з трьох відповідей, іноді це картинки." },
    { uk: "Кожен документ звучить двічі." },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: { uk: "У паузі прочитайте питання й спробуйте передбачити, яке слово чи число почуєте." },
};

const A1_CE: SkillDetailEntry = {
  facts: [timeFact("30 хв"), pointsFact(), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте дуже короткі побутові тексти й можете знайти в них потрібну інформацію.",
  },
  parts: [
    { uk: "Дуже короткі тексти: оголошення, меню, листівки, прості повідомлення." },
    { uk: "Питання з вибором однієї з трьох відповідей і завдання на зіставлення зображень." },
  ],
  how: {
    uk: "Читаєте тексти й відповідаєте за порядком. Тексти короткі, тож головне — уважно читати питання.",
  },
  scoring: GENERIC_SCORING,
  tip: { uk: "Шукайте в тексті слова з питання: ціну, час, місце, ім'я." },
};

const A1_PE: SkillDetailEntry = {
  facts: [timeFact("30 хв"), pointsFact(), countFact("2", LABEL_TASKS), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете заповнити анкету й написати коротке просте повідомлення про себе чи повсякденну ситуацію.",
  },
  parts: [
    { uk: "Формуляр: заповнити 10 пунктів (ім'я, адреса, професія тощо), по 1 балу за кожен правильний." },
    { uk: "Коротке повідомлення, листівка або e-mail приблизно на 40 слів: запросити, подякувати, повідомити новину." },
  ],
  how: {
    uk: "Пишете від руки на бланку. Час один на обидва завдання, тож не затримуйтесь на формулярі.",
  },
  scoring: {
    uk: "25 балів: 10 за формуляр і 15 за повідомлення. Повідомлення оцінюють за п'ятьма критеріями: виконання завдання, зв'язність, доречність звертання, словник і граматика. Якщо написано менше половини мінімуму слів, за завдання ставлять 0.",
  },
  tip: { uk: "Напишіть трохи більше за мінімум і додайте одну-дві деталі: що подобається, коли, де." },
};

const A1_PO: SkillDetailEntry = {
  facts: [timeFact("5–7 хв"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете представитися, поставити просте запитання й зіграти коротку повсякденну сценку.",
  },
  parts: [
    { uk: "Кероване інтерв'ю: розповісти про себе." },
    { uk: "Обмін інформацією: поставити запитання екзаменатору за словами на картках." },
    { uk: "Діалог за ситуацією, наприклад покупка в пекарні." },
  ],
  how: {
    uk: "Спершу 10 хвилин на підготовку, потім розмова з екзаменатором. Говоріть повільно й чітко.",
  },
  scoring: {
    uk: "Оцінюють виконання кожної частини, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
  },
  tip: { uk: "Відповідайте повними короткими фразами й не бійтеся перепитати, якщо не зрозуміли." },
};

// ================================ A2 ================================
const A2_CO: SkillDetailEntry = {
  facts: [timeFact("≈25 хв"), pointsFact(), countFact("4", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте короткі повідомлення про повсякденні справи, роботу, поїздки.",
  },
  parts: [
    { uk: "Чотири вправи, разом до 14 коротких документів: вокзал, робота, повідомлення від друзів, повсякденні ситуації." },
    { uk: "Питання з вибором однієї з трьох відповідей." },
    { uk: "Кожен документ звучить двічі." },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: { uk: "Звертайте увагу на числа, дні тижня й місця: їх часто питають." },
};

const A2_CE: SkillDetailEntry = {
  facts: [timeFact("30 хв"), pointsFact(), countFact("4", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте інструкції, особисті листи, короткі новини й брошури.",
  },
  parts: [
    { uk: "Чотири вправи: таблиця чи оголошення, повідомлення, кілька коротких документів, невелика стаття." },
    { uk: "Здебільшого питання з вибором однієї відповіді; у вправах із текстами можуть бути «правда / неправда» без пояснень." },
  ],
  how: { uk: "Читаєте документи й відповідаєте за порядком тексту." },
  scoring: GENERIC_SCORING,
  tip: { uk: "У питаннях «правда / неправда» знайдіть у тексті місце, яке це підтверджує, а не вгадуйте." },
};

const A2_PE: SkillDetailEntry = {
  facts: [timeFact("45 хв"), pointsFact(), countFact("2", LABEL_TASKS), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете розповісти про подію чи досвід і написати лист-відповідь на запрошення чи прохання.",
  },
  parts: [
    { uk: "Розповідь про подію або власний досвід, наприклад про відпустку." },
    { uk: "Лист-реакція: прийняти чи відхилити запрошення, подякувати, вибачитися. Кожен текст приблизно від 60 слів." },
  ],
  how: { uk: "Два тексти за 45 хвилин. Тримайте регістр відповідним до адресата." },
  scoring: {
    uk: "25 балів: по 12,5 за кожне завдання. Кожне оцінюють за п'ятьма критеріями, до 2,5 бала за критерій. Якщо написано менше половини мінімуму слів, за завдання ставлять 0.",
  },
  tip: { uk: "Використовуйте прості сполучники (et, mais, parce que, alors) і додавайте деталі й почуття." },
};

const A2_PO: SkillDetailEntry = {
  facts: [timeFact("6–8 хв"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете розповісти про себе, виступити з коротким монологом і домовитися про щось у розмові.",
  },
  parts: [
    { uk: "Кероване інтерв'ю: розповідь про себе, хобі (приблизно 1,5 хв)." },
    { uk: "Монолог: витягнути тему й розповісти про неї (приблизно 2 хв)." },
    { uk: "Рольова гра з екзаменатором: домовитися про зустріч, обміняти товар (3–4 хв)." },
  ],
  how: { uk: "10 хвилин на підготовку, потім розмова з екзаменатором." },
  scoring: {
    uk: "Оцінюють виконання кожної з трьох частин, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
  },
  tip: { uk: "У монолозі йдіть за планом: вступ, дві-три думки, коротке завершення." },
};

// ================================ B1 ================================
const B1_CO: SkillDetailEntry = {
  facts: [timeFact("≈25 хв"), pointsFact(), countFact("3", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: { uk: "Чи розумієте радіопередачі, інтерв'ю й обговорення на знайомі теми." },
  parts: [
    { uk: "Три аудіодокументи, кожен до 6 хвилин: радіо, інтерв'ю, дискусії." },
    { uk: "Питання з вибором однієї з трьох відповідей." },
    { uk: "Кожен документ звучить двічі." },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: { uk: "Під час першого прослуховування шукайте загальну тему, під час другого перевіряйте деталі." },
};

const B1_CE: SkillDetailEntry = {
  facts: [timeFact("45 хв"), pointsFact(), countFact("3", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи можете знайти потрібну інформацію й зрозуміти зміст і погляд автора в газетних чи професійних текстах.",
  },
  parts: [
    { uk: "Кілька коротких інформативних документів: оголошення, програми, відгуки. Потрібно вибрати той, що відповідає умовам." },
    { uk: "Довший текст на суспільну тему: питання на розуміння." },
    { uk: "Ще один текст: аналіз змісту й позиції автора." },
  ],
  how: {
    uk: "Усі вправи в одному зошиті, 45 хвилин на все. Питання йдуть за порядком тексту, правильний варіант один.",
  },
  scoring: GENERIC_SCORING,
  tip: { uk: "Спершу прочитайте питання, потім текст, так легше шукати потрібне." },
};

const B1_PE: SkillDetailEntry = {
  facts: [timeFact("45 хв"), pointsFact(), countFact("1", LABEL_TEXT_COUNT), formatFact(VALUE_FORMAT_TEXT)],
  checks: { uk: "Чи можете викласти й обґрунтувати власну думку в зв'язному тексті." },
  parts: [
    {
      uk: "Один текст — лист (формальний чи неформальний) або есе-роздум на загальну тему, наприклад про екологію, віддалену роботу, освіту; мінімум 160 слів. Потрібні факти й особиста думка з прикладами.",
    },
  ],
  how: { uk: "Складіть короткий план і напишіть чистовик. Слова понад мінімум не штрафуються." },
  scoring: {
    uk: "Оцінюють дотримання умов завдання, зв'язність, доречність регістру, словник, граматику.",
  },
  tip: {
    uk: "Розробіть план та тези, два аргументи з прикладами, висновок. Тримайте один регістр від початку до кінця.",
  },
};

const B1_PO: SkillDetailEntry = {
  facts: [timeFact("≈15 хв"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете розповісти про себе, розв'язати ситуацію в розмові й висловити й обґрунтувати думку.",
  },
  parts: [
    { uk: "Інтерв'ю: розмова з екзаменатором про себе." },
    { uk: "Вправа на взаємодію: розв'язати ситуацію разом з екзаменатором, наприклад домовитися чи знайти компроміс." },
    {
      uk: "Висловлення думки: за коротким текстом виділити тему й розповісти про неї приблизно 3 хвилини, екзаменатор може поставити запитання.",
    },
  ],
  how: { uk: "10 хвилин на підготовку, потім розмова з екзаменатором." },
  scoring: {
    uk: "Оцінюють виконання завдання й взаємодію, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
  },
  tip: { uk: "Вчіться підхоплювати репліку, реагуйте на запитання екзаменатора й додавайте свою думку з причиною." },
};

// ================================ B2 ================================
const B2_CO: SkillDetailEntry = {
  facts: [timeFact("≈30 хв"), pointsFact(), countFact("3", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: { uk: "Чи розумієте довгі інтерв'ю, репортажі, виступи, дебати й подкасти." },
  parts: [
    { uk: "Три вправи, разом п'ять аудіодокументів." },
    { uk: "Питання з вибором однієї відповіді." },
    { uk: "Частина документів звучить один раз, частина двічі." },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: { uk: "Зосередьтеся на позиції мовця й на причинах, а не на окремих словах." },
};

const B2_CE: SkillDetailEntry = {
  facts: [timeFact("60 хв"), pointsFact(), countFact("3", LABEL_EXERCISES), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: { uk: "Чи розумієте інформативні й аргументативні тексти й можете розпізнати позицію автора." },
  parts: [
    { uk: "Три вправи, разом п'ять документів." },
    { uk: "Інформативний текст і аргументативний текст зі статей чи есе." },
    { uk: "Третя вправа: розпізнати точки зору авторів. Тільки питання з вибором відповіді." },
  ],
  how: { uk: "60 хвилин на все. Питання йдуть за порядком тексту." },
  scoring: GENERIC_SCORING,
  tip: { uk: "Звертайте увагу на слова-сигнали позиції: cependant, en revanche, selon, certes." },
};

const B2_PE: SkillDetailEntry = {
  facts: [timeFact("60 хв"), pointsFact(), countFact("1", LABEL_TEXT_COUNT), formatFact(VALUE_FORMAT_TEXT)],
  checks: { uk: "Чи можете аргументовано захистити позицію в офіційному чи публіцистичному тексті." },
  parts: [
    {
      uk: "Один текст — лист (скарга, лист до редакції), стаття або допис у форумі чи дебатах; мінімум 250 слів; чітка теза, аргументи «за» і «проти», приклади, структура вступ, розвиток, висновок.",
    },
  ],
  how: { uk: "Складіть план, напишіть чистовик і перевірте регістр. Слова понад мінімум не штрафуються." },
  scoring: { uk: "Оцінюють виконання завдання, зв'язність, доречність регістру, словник, граматику." },
  tip: { uk: "Спершу сформулюйте тезу одним реченням, потім розділіть текст на абзаци з різними аргументами." },
};

const B2_PO: SkillDetailEntry = {
  facts: [timeFact("20 хв"), pointsFact(), countFact("2", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: { uk: "Чи можете структуровано презентувати проблему й захистити свою позицію в дебатах." },
  parts: [
    { uk: "Монолог: прочитати коротку статтю й презентувати її та свою позицію, 5–7 хвилин." },
    { uk: "Дебати з екзаменатором: захищати позицію й відповідати на контраргументи, 10–13 хвилин." },
  ],
  how: { uk: "30 хвилин на підготовку, потім розмова з екзаменатором." },
  scoring: {
    uk: "Оцінюють виконання завдання в кожній частині, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
  },
  tip: { uk: "У дебатах не губіться на контраргументах, визнайте його, а потім поверніться до своєї тези." },
};

export const SKILL_DETAILS: Record<DelfLevel, Record<ExamSection, SkillDetailEntry>> = {
  A1: { CO: A1_CO, CE: A1_CE, PE: A1_PE, PO: A1_PO },
  A2: { CO: A2_CO, CE: A2_CE, PE: A2_PE, PO: A2_PO },
  B1: { CO: B1_CO, CE: B1_CE, PE: B1_PE, PO: B1_PO },
  B2: { CO: B2_CO, CE: B2_CE, PE: B2_PE, PO: B2_PO },
};

export function getSkillDetail(level: DelfLevel, section: ExamSection): SkillDetailEntry {
  return SKILL_DETAILS[level][section];
}

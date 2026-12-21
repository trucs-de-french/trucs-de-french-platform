import type { DelfLevel } from "./evaluation-grids";
import type { ExamSection } from "./exam-structure";
import type { UiLang } from "../ui/product-lang";

// Детальний опис однієї навички DELF для модалки "Огляд іспиту" (задача
// "clickable section cards"). Кожне текстове поле — SkillLocalizedText, не
// голий рядок: uk/fr/en заповнені для всіх 16 записів (задача "FR/EN для
// модалки"), skillText нижче падає на uk лише для значень, де fr/en навмисно
// не задані (самі цифри/абревіатура QCM — однакові в усіх мовах). Фіксовані
// підписи секцій і кнопок (перелічені в задачі окремо) ідуть через існуючий
// i18n (t()), НЕ через цей файл — тут лише сам контент.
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
  fr: "Avant chaque document, une pause permet de lire les questions. Vous répondez pendant l'écoute et après celle-ci.",
  en: "Before each document there is a pause to read the questions. You answer while listening and afterwards.",
};
const GENERIC_SCORING: SkillLocalizedText = {
  uk: "25 балів. Щоб скласти іспит, потрібно набрати щонайменше 5 з 25 у цій компетенції.",
  fr: "25 points. Pour réussir l'examen, il faut obtenir au moins 5 points sur 25 dans cette compétence.",
  en: "25 points. To pass the exam, you need at least 5 out of 25 points in this skill.",
};

// Лейбли плиток-фактів — той самий файл/механізм (SkillLocalizedText), що
// вже використовувався для LABEL_FORMAT_QCM нижче; задача "FR/EN для
// модалки" п.4 поширює той самий підхід на решту лейблів і на одиницю "хв".
const LABEL_TIME: SkillLocalizedText = { uk: "час", fr: "durée", en: "duration" };
const LABEL_POINTS: SkillLocalizedText = { uk: "балів", fr: "points", en: "points" };
const LABEL_FORMAT: SkillLocalizedText = { uk: "формат", fr: "format", en: "format" };
// Лейбл плитки формату лише для CO/CE (QCM) — довший за решту лейблів
// навмисно (задача "small content change"), PE/PO лишаються на
// короткому LABEL_FORMAT вище без змін.
export const LABEL_FORMAT_QCM: SkillLocalizedText = {
  uk: "запитання з декількома варіантами вибору",
  fr: "questions à choix multiples",
  en: "multiple-choice questions",
};
const LABEL_DOCS: SkillLocalizedText = { uk: "документів", fr: "documents", en: "documents" };
const LABEL_EXERCISES: SkillLocalizedText = { uk: "вправи", fr: "exercices", en: "exercises" };
const LABEL_TASKS: SkillLocalizedText = { uk: "завдання", fr: "tâches", en: "tasks" };
const LABEL_PARTS_COUNT: SkillLocalizedText = { uk: "частини", fr: "parties", en: "parts" };
const LABEL_TEXT_COUNT: SkillLocalizedText = { uk: "текст", fr: "texte", en: "text" };

const VALUE_POINTS_25: SkillLocalizedText = { uk: "25" };
// "QCM" — те саме скорочення в усіх трьох мовах, тому лише uk (skillText
// падає на нього для fr/en, той самий фолбек-принцип, що решта файлу).
const VALUE_FORMAT_MC: SkillLocalizedText = { uk: "QCM" };
const VALUE_FORMAT_TEXT: SkillLocalizedText = { uk: "Текст", fr: "Texte", en: "Text" };
const VALUE_FORMAT_ORAL: SkillLocalizedText = { uk: "Усно", fr: "Oral", en: "Oral" };

function timeFact(uk: string, intl: string): SkillFact {
  return { value: { uk, fr: intl, en: intl }, label: LABEL_TIME };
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
  facts: [timeFact("≈20 хв", "≈20 min"), pointsFact(), countFact("5", LABEL_DOCS), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте короткі повсякденні повідомлення: оголошення на вокзалі, у магазині, запис на автовідповідачі.",
    fr: "Si vous comprenez des messages courts de la vie quotidienne : annonces à la gare, en magasin, message sur répondeur.",
    en: "Whether you understand short everyday messages: announcements at the station, in a shop, a voicemail message.",
  },
  parts: [
    {
      uk: "П'ять коротких документів, кожен до 3 хвилин.",
      fr: "Cinq documents courts, chacun de 3 minutes maximum.",
      en: "Five short documents, each up to 3 minutes.",
    },
    {
      uk: "До кожного кілька питань: потрібно вибрати одну з трьох відповідей, іноді це картинки.",
      fr: "Pour chacun, plusieurs questions : il faut choisir une réponse parmi trois, parfois des images.",
      en: "Each one has several questions: you choose one of three answers, sometimes pictures.",
    },
    {
      uk: "Кожен документ звучить двічі.",
      fr: "Chaque document est diffusé deux fois.",
      en: "Each document is played twice.",
    },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: {
    uk: "У паузі прочитайте питання й спробуйте передбачити, яке слово чи число почуєте.",
    fr: "Pendant la pause, lisez les questions et essayez d'anticiper le mot ou le nombre que vous allez entendre.",
    en: "During the pause, read the questions and try to anticipate the word or number you will hear.",
  },
};

const A1_CE: SkillDetailEntry = {
  facts: [timeFact("30 хв", "30 min"), pointsFact(), formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM)],
  checks: {
    uk: "Чи розумієте дуже короткі побутові тексти й можете знайти в них потрібну інформацію.",
    fr: "Si vous comprenez des textes très courts de la vie courante et pouvez y trouver l'information recherchée.",
    en: "Whether you understand very short everyday texts and can find the information you need in them.",
  },
  parts: [
    {
      uk: "Дуже короткі тексти: оголошення, меню, листівки, прості повідомлення.",
      fr: "Des textes très courts : annonces, menus, cartes postales, messages simples.",
      en: "Very short texts: notices, menus, postcards, simple messages.",
    },
    {
      uk: "Питання з вибором однієї з трьох відповідей і завдання на зіставлення зображень.",
      fr: "Des questions à choix multiples à trois réponses et des exercices d'association avec des images.",
      en: "Multiple-choice questions with three answers and image-matching exercises.",
    },
  ],
  how: {
    uk: "Читаєте тексти й відповідаєте за порядком. Тексти короткі, тож головне — уважно читати питання.",
    fr: "Vous lisez les textes et répondez dans l'ordre. Les textes sont courts, l'essentiel est donc de bien lire les questions.",
    en: "You read the texts and answer in order. The texts are short, so the key is to read the questions carefully.",
  },
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Шукайте в тексті слова з питання: ціну, час, місце, ім'я.",
    fr: "Cherchez dans le texte les mots de la question : prix, heure, lieu, nom.",
    en: "Look in the text for the words from the question: price, time, place, name.",
  },
};

const A1_PE: SkillDetailEntry = {
  facts: [timeFact("30 хв", "30 min"), pointsFact(), countFact("2", LABEL_TASKS), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете заповнити анкету й написати коротке просте повідомлення про себе чи повсякденну ситуацію.",
    fr: "Si vous pouvez remplir un formulaire et rédiger un message court et simple sur vous-même ou une situation quotidienne.",
    en: "Whether you can fill in a form and write a short, simple message about yourself or an everyday situation.",
  },
  parts: [
    {
      uk: "Формуляр: заповнити 10 пунктів (ім'я, адреса, професія тощо), по 1 балу за кожен правильний.",
      fr: "Formulaire : remplir 10 rubriques (nom, adresse, profession, etc.), 1 point par rubrique correcte.",
      en: "Form: fill in 10 items (name, address, occupation, etc.), 1 point for each correct item.",
    },
    {
      uk: "Коротке повідомлення, листівка або e-mail приблизно на 40 слів: запросити, подякувати, повідомити новину.",
      fr: "Un message court, une carte postale ou un e-mail d'environ 40 mots : inviter, remercier, annoncer une nouvelle.",
      en: "A short message, postcard or email of about 40 words: invite someone, thank someone, share some news.",
    },
  ],
  how: {
    uk: "Пишете від руки на бланку. Час один на обидва завдання, тож не затримуйтесь на формулярі.",
    fr: "Vous écrivez à la main sur le livret. Le temps est commun aux deux tâches, ne vous attardez donc pas sur le formulaire.",
    en: "You write by hand on the answer sheet. The time is shared between both tasks, so do not spend too long on the form.",
  },
  scoring: {
    uk: "25 балів: 10 за формуляр і 15 за повідомлення. Повідомлення оцінюють за п'ятьма критеріями: виконання завдання, зв'язність, доречність звертання, словник і граматика. Якщо написано менше половини мінімуму слів, за завдання ставлять 0.",
    fr: "25 points : 10 pour le formulaire et 15 pour le message. Le message est noté selon cinq critères : exécution de la tâche, cohérence, adéquation du registre, vocabulaire et grammaire. Si le texte fait moins de la moitié du nombre de mots minimum, la tâche reçoit 0.",
    en: "25 points: 10 for the form and 15 for the message. The message is scored on five criteria: task completion, coherence, appropriate register, vocabulary and grammar. If the text is less than half the minimum word count, the task scores 0.",
  },
  tip: {
    uk: "Напишіть трохи більше за мінімум і додайте одну-дві деталі: що подобається, коли, де.",
    fr: "Écrivez un peu plus que le minimum et ajoutez un ou deux détails : ce que vous aimez, quand, où.",
    en: "Write a little more than the minimum and add one or two details: what you like, when, where.",
  },
};

const A1_PO: SkillDetailEntry = {
  facts: [timeFact("5–7 хв", "5–7 min"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете представитися, поставити просте запитання й зіграти коротку повсякденну сценку.",
    fr: "Si vous pouvez vous présenter, poser une question simple et jouer une courte scène de la vie quotidienne.",
    en: "Whether you can introduce yourself, ask a simple question and act out a short everyday scene.",
  },
  parts: [
    {
      uk: "Кероване інтерв'ю: розповісти про себе.",
      fr: "Entretien dirigé : parler de vous-même.",
      en: "Guided interview: talk about yourself.",
    },
    {
      uk: "Обмін інформацією: поставити запитання екзаменатору за словами на картках.",
      fr: "Échange d'informations : poser des questions à l'examinateur à partir de mots sur des cartes.",
      en: "Exchange of information: ask the examiner questions based on words on cards.",
    },
    {
      uk: "Діалог за ситуацією, наприклад покупка в пекарні.",
      fr: "Dialogue simulé, par exemple un achat à la boulangerie.",
      en: "Role-play dialogue, for example buying something at the bakery.",
    },
  ],
  how: {
    uk: "Спершу 10 хвилин на підготовку, потім розмова з екзаменатором. Говоріть повільно й чітко.",
    fr: "Vous avez d'abord 10 minutes de préparation, puis l'entretien avec l'examinateur. Parlez lentement et clairement.",
    en: "You first have 10 minutes of preparation, then the conversation with the examiner. Speak slowly and clearly.",
  },
  scoring: {
    uk: "Оцінюють виконання кожної частини, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
    fr: "On évalue la réussite de chaque partie, le vocabulaire, la grammaire et la prononciation. L'important est d'être compréhensible, pas d'avoir un accent parfait.",
    en: "Each part's success, vocabulary, grammar and pronunciation are assessed. Being understandable matters, not having a perfect accent.",
  },
  tip: {
    uk: "Відповідайте повними короткими фразами й не бійтеся перепитати, якщо не зрозуміли.",
    fr: "Répondez par des phrases courtes et complètes, et n'hésitez pas à redemander si vous n'avez pas compris.",
    en: "Answer with short, complete sentences, and do not be afraid to ask again if you did not understand.",
  },
};

// ================================ A2 ================================
const A2_CO: SkillDetailEntry = {
  facts: [
    timeFact("≈25 хв", "≈25 min"),
    pointsFact(),
    countFact("4", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи розумієте короткі повідомлення про повсякденні справи, роботу, поїздки.",
    fr: "Si vous comprenez des messages courts sur la vie quotidienne, le travail, les déplacements.",
    en: "Whether you understand short messages about everyday matters, work, travel.",
  },
  parts: [
    {
      uk: "Чотири вправи, разом до 14 коротких документів: вокзал, робота, повідомлення від друзів, повсякденні ситуації.",
      fr: "Quatre exercices, jusqu'à 14 documents courts au total : gare, travail, messages d'amis, situations quotidiennes.",
      en: "Four exercises, up to 14 short documents in total: train station, work, messages from friends, everyday situations.",
    },
    {
      uk: "Питання з вибором однієї з трьох відповідей.",
      fr: "Des questions à choix multiples à trois réponses.",
      en: "Multiple-choice questions with three answers.",
    },
    {
      uk: "Кожен документ звучить двічі.",
      fr: "Chaque document est diffusé deux fois.",
      en: "Each document is played twice.",
    },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Звертайте увагу на числа, дні тижня й місця: їх часто питають.",
    fr: "Soyez attentif aux nombres, aux jours de la semaine et aux lieux : ils sont souvent demandés.",
    en: "Pay attention to numbers, days of the week and places: they are often asked about.",
  },
};

const A2_CE: SkillDetailEntry = {
  facts: [
    timeFact("30 хв", "30 min"),
    pointsFact(),
    countFact("4", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи розумієте інструкції, особисті листи, короткі новини й брошури.",
    fr: "Si vous comprenez des consignes, des lettres personnelles, de courtes actualités et des brochures.",
    en: "Whether you understand instructions, personal letters, short news items and brochures.",
  },
  parts: [
    {
      uk: "Чотири вправи: таблиця чи оголошення, повідомлення, кілька коротких документів, невелика стаття.",
      fr: "Quatre exercices : tableau ou annonce, message, plusieurs documents courts, un petit article.",
      en: "Four exercises: a table or notice, a message, several short documents, a short article.",
    },
    {
      uk: "Здебільшого питання з вибором однієї відповіді; у вправах із текстами можуть бути «правда / неправда» без пояснень.",
      fr: "Surtout des questions à choix multiples ; les exercices avec textes peuvent proposer des questions « vrai / faux » sans justification.",
      en: "Mostly multiple-choice questions; exercises with texts may include 'true / false' questions without justification.",
    },
  ],
  how: {
    uk: "Читаєте документи й відповідаєте за порядком тексту.",
    fr: "Vous lisez les documents et répondez dans l'ordre du texte.",
    en: "You read the documents and answer in the order of the text.",
  },
  scoring: GENERIC_SCORING,
  tip: {
    uk: "У питаннях «правда / неправда» знайдіть у тексті місце, яке це підтверджує, а не вгадуйте.",
    fr: "Pour les questions « vrai / faux », trouvez dans le texte le passage qui le confirme, ne devinez pas.",
    en: "For 'true / false' questions, find the passage in the text that confirms it, do not guess.",
  },
};

const A2_PE: SkillDetailEntry = {
  facts: [timeFact("45 хв", "45 min"), pointsFact(), countFact("2", LABEL_TASKS), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете розповісти про подію чи досвід і написати лист-відповідь на запрошення чи прохання.",
    fr: "Si vous pouvez raconter un événement ou une expérience et rédiger une lettre en réponse à une invitation ou une demande.",
    en: "Whether you can describe an event or experience and write a reply letter to an invitation or request.",
  },
  parts: [
    {
      uk: "Розповідь про подію або власний досвід, наприклад про відпустку.",
      fr: "Récit d'un événement ou d'une expérience personnelle, par exemple des vacances.",
      en: "An account of an event or personal experience, for example a holiday.",
    },
    {
      uk: "Лист-реакція: прийняти чи відхилити запрошення, подякувати, вибачитися. Кожен текст приблизно від 60 слів.",
      fr: "Lettre de réaction : accepter ou refuser une invitation, remercier, s'excuser. Chaque texte compte environ 60 mots minimum.",
      en: "Reaction letter: accept or decline an invitation, thank someone, apologise. Each text is about 60 words minimum.",
    },
  ],
  how: {
    uk: "Два тексти за 45 хвилин. Тримайте регістр відповідним до адресата.",
    fr: "Deux textes en 45 minutes. Adaptez le registre au destinataire.",
    en: "Two texts in 45 minutes. Keep the register appropriate to the recipient.",
  },
  scoring: {
    uk: "25 балів: по 12,5 за кожне завдання. Кожне оцінюють за п'ятьма критеріями, до 2,5 бала за критерій. Якщо написано менше половини мінімуму слів, за завдання ставлять 0.",
    fr: "25 points : 12,5 pour chaque tâche. Chacune est notée selon cinq critères, jusqu'à 2,5 points par critère. Si le texte fait moins de la moitié du nombre de mots minimum, la tâche reçoit 0.",
    en: "25 points: 12.5 for each task. Each one is scored on five criteria, up to 2.5 points per criterion. If the text is less than half the minimum word count, the task scores 0.",
  },
  tip: {
    uk: "Використовуйте прості сполучники (et, mais, parce que, alors) і додавайте деталі й почуття.",
    fr: "Utilisez des connecteurs simples (et, mais, parce que, alors) et ajoutez des détails et des sentiments.",
    en: "Use simple connectors (et, mais, parce que, alors) and add details and feelings.",
  },
};

const A2_PO: SkillDetailEntry = {
  facts: [timeFact("6–8 хв", "6–8 min"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете розповісти про себе, виступити з коротким монологом і домовитися про щось у розмові.",
    fr: "Si vous pouvez parler de vous-même, faire un court monologue et vous mettre d'accord sur quelque chose dans une conversation.",
    en: "Whether you can talk about yourself, give a short monologue and come to an agreement in a conversation.",
  },
  parts: [
    {
      uk: "Кероване інтерв'ю: розповідь про себе, хобі (приблизно 1,5 хв).",
      fr: "Entretien dirigé : parler de vous-même, de vos loisirs (environ 1,5 minute).",
      en: "Guided interview: talk about yourself, your hobbies (about 1.5 minutes).",
    },
    {
      uk: "Монолог: витягнути тему й розповісти про неї (приблизно 2 хв).",
      fr: "Monologue suivi : tirer un sujet au sort et le présenter (environ 2 minutes).",
      en: "Monologue: draw a topic and talk about it (about 2 minutes).",
    },
    {
      uk: "Рольова гра з екзаменатором: домовитися про зустріч, обміняти товар (3–4 хв).",
      fr: "Jeu de rôle avec l'examinateur : fixer un rendez-vous, échanger un article (3 à 4 minutes).",
      en: "Role-play with the examiner: arrange a meeting, exchange an item (3 to 4 minutes).",
    },
  ],
  how: {
    uk: "10 хвилин на підготовку, потім розмова з екзаменатором.",
    fr: "10 minutes de préparation, puis l'entretien avec l'examinateur.",
    en: "10 minutes of preparation, then the conversation with the examiner.",
  },
  scoring: {
    uk: "Оцінюють виконання кожної з трьох частин, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
    fr: "On évalue la réussite de chacune des trois parties, le vocabulaire, la grammaire et la prononciation. L'important est d'être compréhensible, pas d'avoir un accent parfait.",
    en: "Success in each of the three parts, vocabulary, grammar and pronunciation are assessed. Being understandable matters, not having a perfect accent.",
  },
  tip: {
    uk: "У монолозі йдіть за планом: вступ, дві-три думки, коротке завершення.",
    fr: "Dans le monologue, suivez un plan : introduction, deux ou trois idées, courte conclusion.",
    en: "In the monologue, follow a plan: introduction, two or three ideas, short conclusion.",
  },
};

// ================================ B1 ================================
const B1_CO: SkillDetailEntry = {
  facts: [
    timeFact("≈25 хв", "≈25 min"),
    pointsFact(),
    countFact("3", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи розумієте радіопередачі, інтерв'ю й обговорення на знайомі теми.",
    fr: "Si vous comprenez des émissions de radio, des interviews et des débats sur des sujets familiers.",
    en: "Whether you understand radio programmes, interviews and discussions on familiar topics.",
  },
  parts: [
    {
      uk: "Три аудіодокументи, кожен до 6 хвилин: радіо, інтерв'ю, дискусії.",
      fr: "Trois documents audio, chacun de 6 minutes maximum : radio, interview, débat.",
      en: "Three audio documents, each up to 6 minutes: radio, interview, discussion.",
    },
    {
      uk: "Питання з вибором однієї з трьох відповідей.",
      fr: "Des questions à choix multiples à trois réponses.",
      en: "Multiple-choice questions with three answers.",
    },
    {
      uk: "Кожен документ звучить двічі.",
      fr: "Chaque document est diffusé deux fois.",
      en: "Each document is played twice.",
    },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Під час першого прослуховування шукайте загальну тему, під час другого перевіряйте деталі.",
    fr: "Lors de la première écoute, repérez le thème général ; lors de la seconde, vérifiez les détails.",
    en: "During the first listening, identify the general topic; during the second, check the details.",
  },
};

const B1_CE: SkillDetailEntry = {
  facts: [
    timeFact("45 хв", "45 min"),
    pointsFact(),
    countFact("3", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи можете знайти потрібну інформацію й зрозуміти зміст і погляд автора в газетних чи професійних текстах.",
    fr: "Si vous pouvez trouver l'information recherchée et comprendre le contenu et le point de vue de l'auteur dans des textes de presse ou professionnels.",
    en: "Whether you can find the information you need and understand the content and the author's point of view in press or professional texts.",
  },
  parts: [
    {
      uk: "Кілька коротких інформативних документів: оголошення, програми, відгуки. Потрібно вибрати той, що відповідає умовам.",
      fr: "Plusieurs courts documents informatifs : annonces, programmes, avis. Il faut choisir celui qui correspond aux critères donnés.",
      en: "Several short informative documents: notices, programmes, reviews. You must choose the one that matches the given criteria.",
    },
    {
      uk: "Довший текст на суспільну тему: питання на розуміння.",
      fr: "Un texte plus long sur un sujet de société : questions de compréhension.",
      en: "A longer text on a social topic: comprehension questions.",
    },
    {
      uk: "Ще один текст: аналіз змісту й позиції автора.",
      fr: "Un autre texte : analyse du contenu et de la position de l'auteur.",
      en: "Another text: analysis of the content and the author's stance.",
    },
  ],
  how: {
    uk: "Усі вправи в одному зошиті, 45 хвилин на все. Питання йдуть за порядком тексту, правильний варіант один.",
    fr: "Tous les exercices sont dans un même livret, 45 minutes au total. Les questions suivent l'ordre du texte, une seule réponse est correcte.",
    en: "All exercises are in one booklet, 45 minutes in total. The questions follow the order of the text, with one correct answer each.",
  },
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Спершу прочитайте питання, потім текст, так легше шукати потрібне.",
    fr: "Lisez d'abord les questions, puis le texte : il est plus facile de trouver ce qu'il faut.",
    en: "Read the questions first, then the text: it is easier to find what you need.",
  },
};

const B1_PE: SkillDetailEntry = {
  facts: [timeFact("45 хв", "45 min"), pointsFact(), countFact("1", LABEL_TEXT_COUNT), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете викласти й обґрунтувати власну думку в зв'язному тексті.",
    fr: "Si vous pouvez exposer et justifier votre opinion dans un texte cohérent.",
    en: "Whether you can present and justify your own opinion in a coherent text.",
  },
  parts: [
    {
      uk: "Один текст — лист (формальний чи неформальний) або есе-роздум на загальну тему, наприклад про екологію, віддалену роботу, освіту; мінімум 160 слів. Потрібні факти й особиста думка з прикладами.",
      fr: "Un seul texte : une lettre (formelle ou informelle) ou un essai de réflexion sur un sujet général, par exemple l'écologie, le télétravail, l'éducation ; 160 mots minimum. Il faut des faits et une opinion personnelle avec des exemples.",
      en: "One text: a letter (formal or informal) or a reflective essay on a general topic, for example ecology, remote work, education; 160 words minimum. Facts and a personal opinion with examples are required.",
    },
  ],
  how: {
    uk: "Складіть короткий план і напишіть чистовик. Слова понад мінімум не штрафуються.",
    fr: "Faites un plan court puis rédigez au propre. Les mots au-delà du minimum ne sont pas pénalisés.",
    en: "Make a short outline, then write your final version. Words beyond the minimum are not penalised.",
  },
  scoring: {
    uk: "Оцінюють дотримання умов завдання, зв'язність, доречність регістру, словник, граматику.",
    fr: "On évalue le respect de la consigne, la cohérence, l'adéquation du registre, le vocabulaire, la grammaire.",
    en: "Compliance with the task, coherence, appropriate register, vocabulary and grammar are assessed.",
  },
  tip: {
    uk: "Розробіть план та тези, два аргументи з прикладами, висновок. Тримайте один регістр від початку до кінця.",
    fr: "Élaborez un plan et une thèse, deux arguments avec exemples, une conclusion. Gardez le même registre du début à la fin.",
    en: "Develop an outline and a thesis, two arguments with examples, a conclusion. Keep the same register from start to finish.",
  },
};

const B1_PO: SkillDetailEntry = {
  facts: [timeFact("≈15 хв", "≈15 min"), pointsFact(), countFact("3", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете розповісти про себе, розв'язати ситуацію в розмові й висловити й обґрунтувати думку.",
    fr: "Si vous pouvez parler de vous-même, résoudre une situation dans une conversation et exprimer et justifier une opinion.",
    en: "Whether you can talk about yourself, resolve a situation in a conversation, and express and justify an opinion.",
  },
  parts: [
    {
      uk: "Інтерв'ю: розмова з екзаменатором про себе.",
      fr: "Entretien : conversation avec l'examinateur à propos de vous-même.",
      en: "Interview: conversation with the examiner about yourself.",
    },
    {
      uk: "Вправа на взаємодію: розв'язати ситуацію разом з екзаменатором, наприклад домовитися чи знайти компроміс.",
      fr: "Exercice en interaction : résoudre une situation avec l'examinateur, par exemple se mettre d'accord ou trouver un compromis.",
      en: "Interactive exercise: resolve a situation with the examiner, for example reaching an agreement or finding a compromise.",
    },
    {
      uk: "Висловлення думки: за коротким текстом виділити тему й розповісти про неї приблизно 3 хвилини, екзаменатор може поставити запитання.",
      fr: "Expression d'un point de vue : à partir d'un court texte, dégager le thème et en parler pendant environ 3 minutes ; l'examinateur peut poser des questions.",
      en: "Expressing a viewpoint: based on a short text, identify the theme and talk about it for about 3 minutes; the examiner may ask questions.",
    },
  ],
  how: {
    uk: "10 хвилин на підготовку, потім розмова з екзаменатором.",
    fr: "10 minutes de préparation, puis l'entretien avec l'examinateur.",
    en: "10 minutes of preparation, then the conversation with the examiner.",
  },
  scoring: {
    uk: "Оцінюють виконання завдання й взаємодію, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
    fr: "On évalue la réalisation de la tâche et l'interaction, le vocabulaire, la grammaire et la prononciation. L'important est d'être compréhensible, pas d'avoir un accent parfait.",
    en: "Task completion and interaction, vocabulary, grammar and pronunciation are assessed. Being understandable matters, not having a perfect accent.",
  },
  tip: {
    uk: "Вчіться підхоплювати репліку, реагуйте на запитання екзаменатора й додавайте свою думку з причиною.",
    fr: "Entraînez-vous à relancer la conversation, réagissez aux questions de l'examinateur et ajoutez votre opinion avec une raison.",
    en: "Practise picking up the conversation, react to the examiner's questions and add your opinion with a reason.",
  },
};

// ================================ B2 ================================
const B2_CO: SkillDetailEntry = {
  facts: [
    timeFact("≈30 хв", "≈30 min"),
    pointsFact(),
    countFact("3", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи розумієте довгі інтерв'ю, репортажі, виступи, дебати й подкасти.",
    fr: "Si vous comprenez des interviews longues, des reportages, des exposés, des débats et des podcasts.",
    en: "Whether you understand long interviews, reports, talks, debates and podcasts.",
  },
  parts: [
    {
      uk: "Три вправи, разом п'ять аудіодокументів.",
      fr: "Trois exercices, cinq documents audio au total.",
      en: "Three exercises, five audio documents in total.",
    },
    {
      uk: "Питання з вибором однієї відповіді.",
      fr: "Des questions à choix multiples.",
      en: "Multiple-choice questions.",
    },
    {
      uk: "Частина документів звучить один раз, частина двічі.",
      fr: "Certains documents sont diffusés une fois, d'autres deux fois.",
      en: "Some documents are played once, others twice.",
    },
  ],
  how: CO_HOW,
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Зосередьтеся на позиції мовця й на причинах, а не на окремих словах.",
    fr: "Concentrez-vous sur la position du locuteur et sur les raisons, plutôt que sur des mots isolés.",
    en: "Focus on the speaker's position and reasons, rather than individual words.",
  },
};

const B2_CE: SkillDetailEntry = {
  facts: [
    timeFact("60 хв", "60 min"),
    pointsFact(),
    countFact("3", LABEL_EXERCISES),
    formatFact(VALUE_FORMAT_MC, LABEL_FORMAT_QCM),
  ],
  checks: {
    uk: "Чи розумієте інформативні й аргументативні тексти й можете розпізнати позицію автора.",
    fr: "Si vous comprenez des textes informatifs et argumentatifs et pouvez identifier la position de l'auteur.",
    en: "Whether you understand informative and argumentative texts and can identify the author's stance.",
  },
  parts: [
    {
      uk: "Три вправи, разом п'ять документів.",
      fr: "Trois exercices, cinq documents au total.",
      en: "Three exercises, five documents in total.",
    },
    {
      uk: "Інформативний текст і аргументативний текст зі статей чи есе.",
      fr: "Un texte informatif et un texte argumentatif, extraits d'articles ou d'essais.",
      en: "An informative text and an argumentative text, taken from articles or essays.",
    },
    {
      uk: "Третя вправа: розпізнати точки зору авторів. Тільки питання з вибором відповіді.",
      fr: "Troisième exercice : identifier les points de vue des auteurs. Uniquement des questions à choix multiples.",
      en: "Third exercise: identify the authors' points of view. Multiple-choice questions only.",
    },
  ],
  how: {
    uk: "60 хвилин на все. Питання йдуть за порядком тексту.",
    fr: "60 minutes au total. Les questions suivent l'ordre du texte.",
    en: "60 minutes in total. The questions follow the order of the text.",
  },
  scoring: GENERIC_SCORING,
  tip: {
    uk: "Звертайте увагу на слова-сигнали позиції: cependant, en revanche, selon, certes.",
    fr: "Soyez attentif aux mots qui signalent une position : cependant, en revanche, selon, certes.",
    en: "Pay attention to words that signal a stance: cependant, en revanche, selon, certes.",
  },
};

const B2_PE: SkillDetailEntry = {
  facts: [timeFact("60 хв", "60 min"), pointsFact(), countFact("1", LABEL_TEXT_COUNT), formatFact(VALUE_FORMAT_TEXT)],
  checks: {
    uk: "Чи можете аргументовано захистити позицію в офіційному чи публіцистичному тексті.",
    fr: "Si vous pouvez défendre une position de façon argumentée dans un texte officiel ou journalistique.",
    en: "Whether you can defend a position with arguments in a formal or journalistic text.",
  },
  parts: [
    {
      uk: "Один текст — лист (скарга, лист до редакції), стаття або допис у форумі чи дебатах; мінімум 250 слів; чітка теза, аргументи «за» і «проти», приклади, структура вступ, розвиток, висновок.",
      fr: "Un seul texte : une lettre (réclamation, lettre à la rédaction), un article ou une contribution à un forum ou un débat ; 250 mots minimum ; une thèse claire, des arguments « pour » et « contre », des exemples, une structure introduction, développement, conclusion.",
      en: "One text: a letter (complaint, letter to the editor), an article, or a forum or debate post; 250 words minimum; a clear thesis, arguments for and against, examples, an introduction/development/conclusion structure.",
    },
  ],
  how: {
    uk: "Складіть план, напишіть чистовик і перевірте регістр. Слова понад мінімум не штрафуються.",
    fr: "Faites un plan, rédigez au propre et vérifiez le registre. Les mots au-delà du minimum ne sont pas pénalisés.",
    en: "Make an outline, write your final version and check the register. Words beyond the minimum are not penalised.",
  },
  scoring: {
    uk: "Оцінюють виконання завдання, зв'язність, доречність регістру, словник, граматику.",
    fr: "On évalue la réalisation de la tâche, la cohérence, l'adéquation du registre, le vocabulaire, la grammaire.",
    en: "Task completion, coherence, appropriate register, vocabulary and grammar are assessed.",
  },
  tip: {
    uk: "Спершу сформулюйте тезу одним реченням, потім розділіть текст на абзаци з різними аргументами.",
    fr: "Formulez d'abord votre thèse en une phrase, puis divisez le texte en paragraphes avec des arguments différents.",
    en: "First state your thesis in one sentence, then divide the text into paragraphs with different arguments.",
  },
};

const B2_PO: SkillDetailEntry = {
  facts: [timeFact("20 хв", "20 min"), pointsFact(), countFact("2", LABEL_PARTS_COUNT), formatFact(VALUE_FORMAT_ORAL)],
  checks: {
    uk: "Чи можете структуровано презентувати проблему й захистити свою позицію в дебатах.",
    fr: "Si vous pouvez présenter un problème de façon structurée et défendre votre position dans un débat.",
    en: "Whether you can present a problem in a structured way and defend your position in a debate.",
  },
  parts: [
    {
      uk: "Монолог: прочитати коротку статтю й презентувати її та свою позицію, 5–7 хвилин.",
      fr: "Monologue : lire un court article et le présenter avec votre propre position, 5 à 7 minutes.",
      en: "Monologue: read a short article and present it along with your own position, 5 to 7 minutes.",
    },
    {
      uk: "Дебати з екзаменатором: захищати позицію й відповідати на контраргументи, 10–13 хвилин.",
      fr: "Débat avec l'examinateur : défendre votre position et répondre aux contre-arguments, 10 à 13 minutes.",
      en: "Debate with the examiner: defend your position and respond to counter-arguments, 10 to 13 minutes.",
    },
  ],
  how: {
    uk: "30 хвилин на підготовку, потім розмова з екзаменатором.",
    fr: "30 minutes de préparation, puis l'entretien avec l'examinateur.",
    en: "30 minutes of preparation, then the conversation with the examiner.",
  },
  scoring: {
    uk: "Оцінюють виконання завдання в кожній частині, словник, граматику й вимову. Важлива зрозумілість, а не ідеальний акцент.",
    fr: "On évalue la réalisation de la tâche dans chaque partie, le vocabulaire, la grammaire et la prononciation. L'important est d'être compréhensible, pas d'avoir un accent parfait.",
    en: "Task completion in each part, vocabulary, grammar and pronunciation are assessed. Being understandable matters, not having a perfect accent.",
  },
  tip: {
    uk: "У дебатах не губіться на контраргументах, визнайте його, а потім поверніться до своєї тези.",
    fr: "Dans le débat, ne vous laissez pas déstabiliser par un contre-argument : reconnaissez-le, puis revenez à votre thèse.",
    en: "In the debate, do not be thrown by a counter-argument: acknowledge it, then return to your thesis.",
  },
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

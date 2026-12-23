# DELF CE document frames — author reference

A frame gives a CE reading document ("Document 1/2/3...") a themed look —
a poster, a web page, a chat, a form, a menu, etc. — instead of a plain
white panel. Frames are chosen with one marker line, written by hand in
`content_text`; there is no admin picker yet.

Everything below goes inside one CE task_group's `content_text`. Markers
are case-insensitive, can appear in any order, and are never shown to the
student.

## Markers

| Marker | Meaning |
|---|---|
| `[[exercice:N:P]]` | Exercise header (number N, points P) — shown once for the whole exercise card (first group of the cluster) |
| `[[consigne]]` | Everything until the next marker → the instruction panel |
| `[[cadre:NAME:N]]` | Frame NAME (see table below) + palette number N (1-5, default 1) |
| `[[variante:a]]`...`[[variante:f]]` | Layout variant — `presse` reads `a`/`b`/`c`; `web` reads `a`/`b`/`c` (and the "website article" layouts `d`/`e`/`f`); `annonce` reads only `a`. Other frames ignore it. Can appear anywhere, before or after `[[cadre...]]`. Missing or unknown value → no variant, the frame renders exactly as before this feature. |
| `[[journal]]` | Next line only — masthead/brand name. `presse` (all three of its variants) and `web` variantes d/e/f read this as the site's brand name; if absent, no name is shown — never invented. |
| `[[sous-titre]]` | Next line only — subtitle |
| `[[rubrique]]` | Next line only — section label. Read by `presse` and by `web` variantes d/e/f (breadcrumb/nav) |
| `[[etiquette]]` | Next line only — tag/category for `annonce`. `web` variante e instead reads it as a comma-separated list of tags |
| `[[site]]` | Next line only — a domain, e.g. `atelier-mer.be` (web) |
| `[[accroche]]` | Next line only — the document's hook/slogan. `affiche` and `annonce` variante a show it as a distinct headline; `web` (default/a/b/c) shows it as its own paragraph above the body; `web` variantes d/e/f use it as the chapeau instead of the first `[[texte]]` paragraph, when present; any other frame, or no frame at all, shows this line as a normal first paragraph of the reading text instead |
| `[[titre]]` | Next line only — document title |
| `[[texte]]` | Everything until the next marker → the reading text (frame-specific grammar below applies to this field) |
| `[[notes]]` or `[[notes:TYPE]]` | Everything after it → footnotes/source. `TYPE` is optional (`calendrier`, `contact`, `lieu`, `info`) and picks the footer-band icon for `affiche`, `web` (with or without a variant) and `annonce` variante a — see below. An unknown/missing TYPE behaves exactly like plain `[[notes]]`, never an error. Every other frame ignores TYPE and keeps the small muted footnote style. |
| `[[explication]]` | Everything until the next marker → the answer key for the "Explication" panel (student CE exercise rows), one item per non-empty line — see below. Never shown as text. |

Inside `[[consigne]]` only, text between double asterisks is bold:
`**like this**` → **like this**. Unmatched/unpaired `**` is left as plain
text. This is not supported anywhere else (not in `[[texte]]`, `[[notes]]`,
`[[titre]]`, etc.).

```
[[consigne]]
Lisez le texte puis répondez aux questions.
**Attention :** citez le document pour justifier chaque réponse.
```

`[[cadre]]` can appear in any group of an exercise cluster — each group
row gets its own frame independently. A group with no `[[cadre...]]` (or
an unknown NAME) renders as a plain white panel, exactly as before this
feature existed.

## `[[explication]]` — the answer-key for the "Explication" panel

One item per non-empty line, four parts separated by `" | "` (space,
pipe, space — not a bare `|`, so a pipe inside the answer/explanation
text itself doesn't get mistaken for the separator):

```
N | ANSWER | EVIDENCE | EXPLANATION
```

- `N` — the item's sequential number (1, 2, 3...) inside the group,
  counting across the group's task cards in display order: for a
  `checkbox_grid` that's the row number, for single-item
  `multiple_choice`/`true_false` tasks it's the task's order.
- `ANSWER` — a short correct-answer label, e.g. `OUI`, `NON`, `VRAI`,
  `FAUX`, or a letter.
- `EVIDENCE` — one or more exact substrings of the group's `[[texte]]`
  (or `[[accroche]]`), separated by `" ;; "` (space, two semicolons,
  space), used to highlight supporting phrases in the annotated text.
  Spacing is trimmed on each phrase. A phrase not found in the text is
  skipped silently.
- `EXPLANATION` — one or two French sentences; this is French content,
  never translated.

A line without exactly four `" | "`-separated parts, or with a
non-numeric `N`, is skipped silently — never an error. Parsed by the
pure helper `parseExplication` (`src/lib/delf/parse-explication.ts`).

```
[[explication]]
1 | VRAI | nettoyage annuelle de la plage | Le texte annonce explicitement un événement annuel de nettoyage.
2 | FAUX | Gants et sacs fournis sur place | Les gants et sacs sont fournis ;; aucune inscription payante n'est mentionnée.
```

## Palettes

Pick with `[[cadre:NAME:N]]`, N = 1 to 5:

| N | Name | --f-main | --f-soft |
|---|---|---|---|
| 1 | Forêt | `#2f6b4f` | `#e6f2ea` |
| 2 | Océan | `#1f5f99` | `#e5f0fa` |
| 3 | Terracotta | `#b4472f` | `#fbece6` |
| 4 | Prune | `#6b3a7d` | `#f1e7f5` |
| 5 | Ocre | `#8a5d0f` | `#f8efd6` |

White text on `--f-main` passes WCAG AA (≥4.5:1) for all five — worst case
is Terracotta at 5.41:1.

## The 15 frames

### affiche — poster
Header band (title + subtitle, unchanged). Body: an optional
`[[accroche]]` headline (19px sans-serif bold, palette-coloured, through
`DelfReadingText` so its words stay clickable) comes first, then
`[[texte]]` split into paragraphs on blank lines (each paragraph through
its own `DelfReadingText` call, 8px gap between paragraphs, no empty
rows — a `[[texte]]` with no blank line still renders as a single
paragraph exactly as before) — nothing in the body is auto-highlighted
(no bold/colour on prices, times, numbers).

`[[notes]]` becomes a bottom footer band (palette soft background,
palette-main bold text) instead of the small muted note style other
frames use. The footer band is for practical small print only — booking
info, opening days, contact, address — not for ordinary reading content.
An optional type picks the icon shown at the left (16px, `aria-hidden`):

| Type | Icon |
|---|---|
| `calendrier` | CalendarDays (dates/hours) |
| `contact` | Phone |
| `lieu` | MapPin (address) |
| `info` | Info (anything else practical) |

Plain `[[notes]]` (no type) shows no icon at all — the text just starts
at the band's left padding.
```
[[titre]]
Grand nettoyage de la plage
[[sous-titre]]
Samedi 14 juin, 9h-13h
[[cadre:affiche:1]]
[[accroche]]
Ensemble pour une plage propre !
[[texte]]
Rejoignez les bénévoles pour la journée annuelle de nettoyage...

Rendez-vous à 9h devant la capitainerie, gants et sacs fournis.
[[notes:calendrier]]
Samedi 14 juin, 9h-13h — inscription sur place.
```
A second document reusing the same frame without a notes type:
```
[[cadre:affiche:2]]
[[texte]]
Venez découvrir notre nouvel atelier de réparation de vélos.
[[notes]]
Entrée libre, places limitées.
```

### web — web page
Browser bar (dots + `[[site]]` domain pill), nav strip (brand = `[[site]]`
if no `[[sous-titre]]`, otherwise `[[sous-titre]]`), hero heading from
`[[titre]]`. Optional decorative button: a line `[bouton] Texte` anywhere
in the text. `[[accroche]]` (if present) renders as its own paragraph
right above the body, and `[[notes]]`/`[[notes:TYPE]]` render as a
footer band with icon (same style as the affiche footer) — nothing from
`content_text` is dropped, with or without a `[[variante]]`.
```
[[titre]]
Réservez votre atelier
[[site]]
atelier-mer.be
[[cadre:web:2]]
[[texte]]
Chaque samedi, venez apprendre à...
[bouton] Je m'inscris
```

#### web variante a — "school site"
Dot bar with site pill, then a filled hero band (palette `--f-main`)
with centered `[[titre]]` + `[[accroche]]` in white, then the body, then
a footer note with icon.
```
[[titre]]
Document 2 — Atelier de réparation de vélos
[[site]]
atelier-mer.be
[[accroche]]
Apprenez à réparer votre vélo vous-même !
[[cadre:web:2]]
[[variante:a]]
[[texte]]
Chaque samedi, un mécanicien bénévole vous accueille à l'atelier...
[[notes:lieu]]
12 rue du Port, derrière la capitainerie.
```

#### web variante b — "portal card"
Breadcrumb strip with the site name, then a row with a square initials
badge (from the organisation name in `[[titre]]`, ignoring a leading
"Document N —") next to the title and accroche, then the body, then the
note in a soft palette box with icon.
```
[[titre]]
Document 2 — Mairie de Verville
[[site]]
mairie-verville.fr
[[accroche]]
Toutes les démarches administratives en ligne.
[[cadre:web:2]]
[[variante:b]]
[[texte]]
Le service état civil est ouvert du lundi au vendredi...
[[notes:contact]]
01 23 45 67 89
```

#### web variante c — "page with menu"
Site name on the left and a decorative, non-clickable
"Accueil · Cours · Contact" row on the right, above an accent rule;
large left-aligned title, accroche, body with a left rule, footer note
with icon.
```
[[titre]]
Document 2 — École de musique Do Ré Mi
[[site]]
ecole-doremi.fr
[[accroche]]
Des cours pour tous les âges, toute l'année.
[[cadre:web:2]]
[[variante:c]]
[[texte]]
Nos professeurs accompagnent chaque élève à son rythme...
[[notes:calendrier]]
Inscriptions ouvertes jusqu'au 30 septembre.
```

#### web variante d — "magazine site"
Browser dot bar with the site address; site header with the brand name
(`[[journal]]`, serif) on the left and a decorative
"Accueil · `[[rubrique]]` · Société · Contact" row on the right (the
`[[rubrique]]` segment is dropped silently if absent — the rest of the
label is fixed layout chrome, not content), over a 3px accent rule.
Centered serif title and italic chapeau — the chapeau is `[[accroche]]`
when present, otherwise the first `[[texte]]` paragraph. Body in up to 3
columns (`column-width` ~165px, so it's 1 column on a phone) with column
rules; footnotes (from `[[notes]]`) under a divider.
```
[[titre]]
Le grand retour du marché nocturne
[[journal]]
Le Mag de Verville
[[rubrique]]
Culture
[[site]]
lemagdeverville.fr
[[cadre:web:3]]
[[variante:d]]
[[texte]]
Chaque été, le marché nocturne attire des centaines de visiteurs...

Artisans, producteurs locaux et food trucks se partagent la place...
[[notes]]
Tous les vendredis soirs, de juin à août.
```

#### web variante e — "news portal"
Filled `--f-main` top band with the brand name (`[[journal]]`);
breadcrumb "Accueil › `[[rubrique]]`"; large left-aligned serif title;
bold chapeau with a left accent bar; body in up to 2 columns; tags from
`[[etiquette]]` (comma-separated) shown as small "# tag" pills;
footnotes.
```
[[titre]]
La commune investit dans les pistes cyclables
[[journal]]
Verville Infos
[[rubrique]]
Transports
[[etiquette]]
vélo, mobilité, travaux
[[cadre:web:2]]
[[variante:e]]
[[texte]]
Trois kilomètres de nouvelles pistes seront livrés d'ici la fin de l'année...

Le budget voté par le conseil municipal s'élève à 450 000 euros...
[[notes]]
Les travaux débutent le 2 janvier.
```

#### web variante f — "association site"
Filled header band with "◆ `[[journal]]`" on the left and a purely
decorative "Actualités · Projets · Agenda" row on the right; a soft
hero block with the breadcrumb "`[[site]]` › `[[rubrique]]`", the title,
and an italic chapeau; body in up to 2 columns (`column-width` ~240px);
footnotes rendered as small soft cards — term in bold, definition below
— that wrap on narrow screens. A leading `*` on a footnote line is kept
next to the term so the asterisk-to-term relation stays visible.
```
[[titre]]
Notre nouvelle permanence d'accueil
[[journal]]
Les Amis du Quartier
[[rubrique]]
Vie associative
[[site]]
amisduquartier.org
[[cadre:web:4]]
[[variante:f]]
[[texte]]
L'association ouvre une permanence chaque mercredi après-midi...

Toute personne intéressée peut s'y présenter sans rendez-vous...
[[notes]]
*permanence : créneau régulier où des bénévoles reçoivent le public.
```

### email
Leading lines `De :`, `À :`, `Objet :` become the header (avatar initials
from `De :`); everything after is the body.
```
[[cadre:email:3]]
[[texte]]
De : Camille Dubois
À : Les habitants du quartier
Objet : Réunion de copropriété

Bonjour à tous, la prochaine réunion aura lieu...
```

### sms — chat
`[[titre]]` is the contact name. Each non-empty line of the text is a
bubble: `> ` = incoming (left), `< ` = outgoing (right); a line with
neither prefix also renders as incoming.
```
[[titre]]
Léa
[[cadre:sms:4]]
[[texte]]
> Tu es bien arrivée ?
< Oui, le train avait du retard mais ça va
> Super, à ce soir alors
```

### formulaire — form
`[[titre]]` is the header band. A line ending with `:` → a labeled blank
field; `[ ] Texte` → a checkbox row; `[bouton] Texte` → a button. Nothing
is a real input.
```
[[titre]]
Inscription à l'atelier
[[cadre:formulaire:1]]
[[texte]]
Nom :
Adresse e-mail :
[ ] Je souhaite recevoir la newsletter
[bouton] Envoyer
```

### carte — card (invitation-style)
`[[sous-titre]]` above `[[titre]]`, centered, double border, warm paper
background regardless of palette.
```
[[titre]]
Vernissage
[[sous-titre]]
Vous êtes cordialement invité(e)
[[cadre:carte:5]]
[[texte]]
Le 3 mars à 18h, galerie du centre-ville...
```

### annonce — classified ad
`[[etiquette]]` is a small tag pill. The last line starting with
`Contact :` is pulled onto its own strip.
```
[[titre]]
Vélo à vendre
[[etiquette]]
Petites annonces
[[cadre:annonce:1]]
[[texte]]
Vélo de ville, bon état, peu utilisé.
Contact : 06 12 34 56 78
```

#### annonce variante a — "advertisement"
Dashed border in the palette colour; `[[etiquette]]` as a small soft
pill; `[[accroche]]` as the big headline (serif, palette-coloured);
`[[sous-titre]]` (if present) under the headline; `[[titre]]` below that
as the advertiser's signature; `[[texte]]` paragraphs; `[[notes]]`/
`[[notes:TYPE]]` in a soft footer strip with icon; a trailing
`Contact :` line still gets its own strip, exactly as the default
layout — only shown when the text actually has one.
```
[[titre]]
Institut Langues Plus (Genève)
[[etiquette]]
Cours de français
[[accroche]]
Apprenez le français avec nous, à votre rythme !
[[sous-titre]]
Cours du soir et week-end
[[cadre:annonce:4]]
[[variante:a]]
[[texte]]
Petits groupes, professeurs natifs, tous niveaux bienvenus.

Inscriptions ouvertes toute l'année.
Contact : 022 345 67 89
[[notes:lieu]]
12 rue du Rhône, Genève.
```

### presse — newspaper article
`[[rubrique]]` is the section label. The first paragraph of the text is
the chapeau (italic lead); the rest flows in two columns on wider screens.
```
[[titre]]
La médiathèque fête ses 20 ans
[[rubrique]]
Culture
[[cadre:presse:2]]
[[texte]]
La médiathèque municipale célèbre cette année deux décennies au service...

Ouverte en 2004, elle a connu plusieurs agrandissements...

Aujourd'hui, elle accueille plus de mille visiteurs par semaine...
[[notes]]
Source : journal municipal, mars 2024.
```

`[[journal]]` (masthead name) is optional on every presse document,
default layout included — it's simply not shown anywhere today unless a
variant is picked.

#### presse variante a — "classic"
Centered serif newspaper name with a double rule under it, rubrique
centered between rules, centered serif title, centered italic chapeau,
body in up to 3 columns with column rules, drop cap on the first body
paragraph. Footnotes (from `[[notes]]`) sit under the columns.
```
[[titre]]
La médiathèque fête ses 20 ans
[[journal]]
Le Petit Verville
[[rubrique]]
Culture
[[cadre:presse:2]]
[[variante:a]]
[[texte]]
La médiathèque municipale célèbre cette année deux décennies au service...

Ouverte en 2004, elle a connu plusieurs agrandissements...

Aujourd'hui, elle accueille plus de mille visiteurs par semaine...
[[notes]]
Source : journal municipal, mars 2024.
```

#### presse variante b — "report"
Thick top border in the palette colour, rubrique as a filled pill, large
left-aligned serif title, chapeau with a left accent bar, body in 2
columns, footnotes under a divider.
```
[[titre]]
Grand nettoyage de la plage : un succès
[[journal]]
Le Petit Verville
[[rubrique]]
Environnement
[[cadre:presse:1]]
[[variante:b]]
[[texte]]
Plus de cent bénévoles se sont retrouvés samedi pour la journée annuelle...

L'événement, organisé depuis cinq ans, attire chaque année plus de monde...
[[notes]]
*Les gants et sacs étaient fournis par la mairie.
```

#### presse variante c — "bulletin"
Full-width filled header block with "journal · rubrique" and the title;
body in a wide column, footnotes in a soft side box headed
"Vocabulaire" that wraps under the text on narrow screens.
```
[[titre]]
Réunion de copropriété : ce qui change
[[journal]]
La Gazette du Quartier
[[rubrique]]
Vie locale
[[cadre:presse:4]]
[[variante:c]]
[[texte]]
La prochaine réunion de copropriété aura lieu le 14 mars...

Un point sera fait sur les travaux de la toiture...
[[notes]]
*copropriété : ensemble des propriétaires d'un immeuble.
```

### interview
Any paragraph whose first line ends with `?` is shown as a question +
answer; other paragraphs render as plain text.
```
[[titre]]
Rencontre avec une bénévole
[[cadre:interview:3]]
[[texte]]
Depuis quand faites-vous du bénévolat ?
Depuis cinq ans maintenant, j'ai commencé après ma retraite.

Qu'est-ce qui vous plaît le plus ?
Le contact avec les gens, sans aucun doute.
```

### tableau — table
A line containing ` | ` is a table row (first such line = header). Lines
without ` | ` become ordinary paragraphs before/after the table.
```
[[titre]]
Horaires de la piscine
[[cadre:tableau:2]]
[[texte]]
Jour | Matin | Après-midi
Lundi | 7h-9h | 14h-18h
Mardi | Fermé | 14h-20h
```

### panneau — information panel
Header band with an info icon + `[[titre]]`, plain body.
```
[[titre]]
Travaux sur la ligne 4
[[cadre:panneau:1]]
[[texte]]
En raison de travaux, la ligne 4 sera interrompue...
```

### menu — restaurant menu
`[[titre]]` centered. A line with ` | ` is an item (name | price) with a
dotted leader; any other line is a centered heading.
```
[[titre]]
Le Bistrot du Marché
[[cadre:menu:5]]
[[texte]]
Entrées
Soupe du jour | 5 €
Salade de chèvre chaud | 8 €
Plats
Poulet rôti, frites | 14 €
```

### forum
A line starting with `@` begins a post (`@Nom · date`, date optional); a
line starting with `@@` begins an indented reply. Following lines (until
the next `@`/`@@`) are that post's text.
```
[[titre]]
Covoiturage ce week-end ?
[[cadre:forum:4]]
[[texte]]
@Nadia · 10 mars
Quelqu'un va à la foire samedi ? Je cherche une place dans une voiture.
@@Karim · 10 mars
Je pars de la gare à 9h, il reste de la place !
```

### lettre — formal letter
First paragraph = sender (right-aligned), second = recipient, a line
`Objet :` anywhere after that is highlighted in bold.
```
[[cadre:lettre:1]]
[[texte]]
Julien Mercier
12 rue des Lilas, Lyon

Service clientèle
Société Immo+

Objet : Demande de remboursement

Madame, Monsieur, je me permets de vous écrire concernant...
```

### courrier — newsletter masthead
`[[titre]]` is the masthead text (double top border). A final line
starting with `— ` is shown as a signature.
```
[[titre]]
La Gazette du Quartier — Mars 2024
[[cadre:courrier:2]]
[[texte]]
Ce mois-ci, retrouvez toutes les nouvelles de votre quartier...
— L'équipe de rédaction
```

## Notes for authors

- A marker with an unrecognised NAME, or no `[[cadre...]]` at all, falls
  back to the plain white reading panel — never an error, never hidden
  text.
- Any line that doesn't match a frame's expected grammar is still shown
  (as a plain paragraph) — text is never silently dropped.
- Word clicks and "add to dictionary" always work inside a frame, on every
  piece of the actual reading text (headings/labels/metadata like `De :`,
  table headers, menu prices are not clickable — they're document chrome,
  not reading content).
- `[[variante]]` with an unrecognised value, or no `[[variante]]` at all,
  renders `presse`/`web` exactly as documented above (no variant) — never
  an error. Every other frame ignores `[[variante]]` entirely.
- The Explication panel's evidence highlighting works in `presse`/`web`
  with or without a variant (and in `affiche`/`interview`, as before) —
  evidence may point into `[[accroche]]`, `[[texte]]` or `[[notes]]`, and
  a phrase that includes a footnote's leading `*` still matches.

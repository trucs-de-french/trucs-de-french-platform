import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n/t";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { getPreviewCourseId, isVisibleToEnrolledStudent } from "@/lib/course-preview";
import { PreviewBanner, PreviewBlocked } from "@/components/preview-banner";
import { getFilmPageData } from "@/lib/cabinet/film-page-data";
import { resolveFilmSynopsis } from "@/lib/cabinet/film-synopsis";
import { CabinetMobileHeader } from "@/components/cabinet/mobile-header";
import { CardTitle } from "@/components/cabinet/card-title";
import { FilmHeaderCard } from "@/components/cabinet/library/film-header-card";
import { FilmAboutBlock } from "@/components/cabinet/library/film-about-block";
import { FilmSceneRow } from "@/components/cabinet/library/film-scene-row";
import type { Profile } from "@/lib/supabase/profile";

type ProductRow = {
  id: string;
  title: string;
  description: string | null;
  type: "film" | "delf";
  level: string | null;
  levels: string[] | null;
  cover_image_url: string | null;
  cover_focus_x: number | null;
  cover_focus_y: number | null;
  is_published: boolean;
  archived_at: string | null;
  audience: string[] | null;
  special_tags: string[] | null;
  genres: string[] | null;
  release_year: number | null;
  synopsis_uk: string | null;
  synopsis_fr: string | null;
  synopsis_en: string | null;
};

export default async function FilmPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null; // guarded by cabinet/layout.tsx — не повинно трапитись
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("ui_lang, role")
    .eq("id", user.id)
    .single<Pick<Profile, "ui_lang" | "role">>();

  const lang = normalizeUiLang(profile?.ui_lang);
  const isTeacher = profile?.role === "teacher";

  // RLS (products_select, 0001_init.sql/0027_archive_products.sql) сама
  // фільтрує: студент без is_teacher() бачить рядок лише коли
  // is_published і не archived_at — невідомий/недоступний productId дає
  // 0 рядків тут ОДНАКОВО, тож notFound() нижче коректний для обох
  // випадків без потреби розрізняти їх.
  const { data: product } = await supabase
    .from("products")
    .select(
      "id, title, description, type, level, levels, cover_image_url, cover_focus_x, cover_focus_y, is_published, archived_at, audience, special_tags, genres, release_year, synopsis_uk, synopsis_fr, synopsis_en"
    )
    .eq("id", productId)
    .single<ProductRow>();

  if (!product) {
    notFound();
  }

  // Films only — DELF має власну структуру (/courses/[productId],
  // delf-course-tabs.tsx), ця сторінка на нього не розповсюджується.
  if (product.type !== "film") {
    redirect(`/courses/${productId}`);
  }

  const previewCourseId = await getPreviewCourseId();
  const isPreviewing = previewCourseId === productId;

  if (isPreviewing) {
    // "Переглянути як студент" (admin/courses/actions.ts) — симулює
    // РІВНО те, що реальний записаний студент побачив би для цього
    // is_published/archived_at, НЕЗАЛЕЖНО від реального enrollment
    // вчителя (якого зазвичай немає). PreviewBlocked — та сама картка,
    // що /courses/[productId]/scenes/[sceneId] показує в цьому ж
    // випадку (ніколи 404, задача прямо вимагає "must not 404").
    if (!isVisibleToEnrolledStudent(product)) {
      return (
        <div className="flex flex-col gap-6">
          <CabinetMobileHeader />
          <PreviewBlocked productId={productId} />
        </div>
      );
    }
  } else if (!isTeacher) {
    // Реальний (не preview) доступ лише ЗАПИСАНОМУ активному студенту —
    // products_select сам по собі пропускає БУДЬ-ЯКОГО залогіненого
    // користувача, щойно курс опубліковано (enrollment там не
    // перевіряється взагалі, лише is_published/archived_at), тож без
    // цього явного запиту сторінка фільму була б видна будь-кому за
    // прямим посиланням — задача прямо вимагає notFound() для "anyone
    // else". Вчитель (isTeacher) — без цієї перевірки взагалі, той
    // самий безумовний доступ, що is_teacher() дає йому в scenes_select/
    // tasks_select напряму.
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", user.id)
      .eq("product_id", productId)
      .eq("status", "active")
      .maybeSingle();
    if (!enrollment) notFound();
  }

  const levels =
    product.levels && product.levels.length > 0 ? product.levels : product.level ? [product.level] : [];

  const { scenes, vocabCount, exerciseCount, pointsEarned, pointsPossible } = await getFilmPageData(
    supabase,
    user.id,
    productId
  );

  const synopsis = resolveFilmSynopsis(
    lang,
    { uk: product.synopsis_uk, fr: product.synopsis_fr, en: product.synopsis_en },
    product.description
  );

  return (
    <div className="flex flex-col gap-6">
      <CabinetMobileHeader />

      {isPreviewing && <PreviewBanner productId={productId} />}

      {/* Задача-редизайн "about the film" — компактна картка (2/5) +
          блок "Про фільм" (3/5) поруч на десктопі (md: 768px, той самий
          брейкпоінт, що решта проєкту), одна колонка на телефоні —
          md:grid-cols-5/md:col-span-* (звичайні Tailwind-утиліти, жодного
          нового unlayered-класу в globals.css, тож конфлікту шарування з
          Tailwind-варіантами тут бути не може, той самий принцип, що вже
          задокументований по файлу). */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        <div className="md:col-span-2">
          <FilmHeaderCard
            lang={lang}
            title={product.title}
            coverUrl={product.cover_image_url}
            coverFocusX={product.cover_focus_x}
            coverFocusY={product.cover_focus_y}
          />
        </div>
        <div className="md:col-span-3">
          <FilmAboutBlock
            lang={lang}
            levels={levels}
            audience={product.audience ?? []}
            specialTags={product.special_tags ?? []}
            releaseYear={product.release_year}
            genres={product.genres ?? []}
            vocabCount={vocabCount}
            exerciseCount={exerciseCount}
            pointsEarned={pointsEarned}
            pointsPossible={pointsPossible}
            synopsis={synopsis}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {/* Задача "Сцени" heading must look like home subheadings (Тижнева
            ціль тощо)" — CardTitle (card-title.tsx), той самий спільний
            заголовок, що всі Home/Settings/Progress-картки вже
            використовують (золота риска-акцент під текстом,
            .cabinet-card-title::after, globals.css) — тут напряму над
            грідом рядків сцен, не всередині .cabinet-card (ця секція не
            картка), сам стиль заголовка від цього не залежить. */}
        <CardTitle>{t(lang, "library.film.scenesHeading")}</CardTitle>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {scenes.map((scene) => (
            <FilmSceneRow key={scene.id} lang={lang} row={scene} />
          ))}
        </div>
      </div>
    </div>
  );
}

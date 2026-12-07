import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n/t";
import { normalizeUiLang } from "@/lib/ui/product-lang";
import { getPreviewCourseId, isVisibleToEnrolledStudent } from "@/lib/course-preview";
import { PreviewBanner, PreviewBlocked } from "@/components/preview-banner";
import { getFilmPageData } from "@/lib/cabinet/film-page-data";
import { CabinetMobileHeader } from "@/components/cabinet/mobile-header";
import { FilmHeaderCard } from "@/components/cabinet/library/film-header-card";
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
  is_published: boolean;
  archived_at: string | null;
};

// Той самий ArrowLeft-рядок "назад", що PageHeader (components/cabinet/
// page-header.tsx) рендерить усередині себе — тут окремо, НЕ через
// PageHeader: ця сторінка має власний H1 (назва фільму) УСЕРЕДИНІ
// FilmHeaderCard (разом із обкладинкою/чипами/прогресом/кнопкою, одна
// картка-афіша), а PageHeader вимагає title окремим пропом і завжди
// рендерить ще один h1 над усім — зайвий порожній/дубльований заголовок
// на сторінці, якого тут немає сенсу тримати.
function BackToLibraryLink({ label }: { label: string }) {
  return (
    <Link href="/cabinet/library" className="cabinet-back-link" aria-label={label}>
      <span className="cabinet-back-link-circle">
        <ArrowLeft size={18} strokeWidth={2} className="cabinet-back-link-icon" aria-hidden="true" />
      </span>
      <span className="cabinet-back-link-label">{label}</span>
    </Link>
  );
}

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
    .select("id, title, description, type, level, levels, cover_image_url, is_published, archived_at")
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
          <BackToLibraryLink label={t(lang, "cabinet.nav.library")} />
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

  const { scenes, unitsDone, unitsTotal, progressFraction, headerAction } = await getFilmPageData(
    supabase,
    user.id,
    productId
  );

  return (
    <div className="flex flex-col gap-6">
      <CabinetMobileHeader />
      <BackToLibraryLink label={t(lang, "cabinet.nav.library")} />

      {isPreviewing && <PreviewBanner productId={productId} />}

      <FilmHeaderCard
        lang={lang}
        title={product.title}
        description={product.description}
        coverUrl={product.cover_image_url}
        levels={levels}
        unitsDone={unitsDone}
        unitsTotal={unitsTotal}
        progressFraction={progressFraction}
        headerAction={headerAction}
      />

      <div className="flex flex-col gap-3">
        <h2 className="font-body text-base font-semibold text-[var(--cabinet-ink)]">
          {t(lang, "library.film.scenesHeading")}
        </h2>
        <div className="flex flex-col gap-2">
          {scenes.map((scene) => (
            <FilmSceneRow key={scene.id} lang={lang} row={scene} />
          ))}
        </div>
      </div>
    </div>
  );
}

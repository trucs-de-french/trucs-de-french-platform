import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/supabase/profile";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;
type AuthUser = Awaited<ReturnType<SupabaseClient["auth"]["getUser"]>>["data"]["user"];

export type CabinetNavProfile = {
  displayName: string | null;
  avatarUrl: string | null;
  avatarMascot: string | null;
  isTeacher: boolean;
  // profiles.ui_lang — мова РЕЙКИ й іншого кабінетного хрому (та сама
  // колонка, що й cabinet/layout.tsx читає для lang CabinetSidebar).
  // DELF-сторінки НЕ передають це в LangProvider/ExerciseBlock — контент
  // вправ там лишається на products.ui_lang навмисно (задача "sidebar
  // chrome only", не чіпати лексику/зміст тесту).
  uiLang: string | null;
};

// Дані для CabinetSidebar (ім'я/аватар/роль/мова) поза /cabinet — ТОЙ
// САМИЙ запит і той самий фолбек (email до "@", avatar_url/avatar_mascot
// окремим запитом з try/catch на ще не застосовану міграцію 0066), що
// вже дублюється в cabinet/layout.tsx і scenes/[sceneId]/page.tsx —
// піднято сюди, щоб DELF-сторінки (курс/тест/trial), яким потрібна та
// сама рейка, не писали це втретє.
export async function getCabinetNavProfile(
  supabase: SupabaseClient,
  user: NonNullable<AuthUser>,
): Promise<CabinetNavProfile> {
  const { data: coreProfile } = await supabase
    .from("profiles")
    .select("role, full_name, ui_lang")
    .eq("id", user.id)
    .single<Pick<Profile, "role" | "full_name" | "ui_lang">>();

  let avatarUrl: string | null = null;
  let avatarMascot: string | null = null;
  try {
    const { data: extra } = await supabase
      .from("profiles")
      .select("avatar_url, avatar_mascot")
      .eq("id", user.id)
      .single<Pick<Profile, "avatar_url" | "avatar_mascot">>();
    avatarUrl = extra?.avatar_url ?? null;
    avatarMascot = extra?.avatar_mascot ?? null;
  } catch {
    // міграція 0066 ще не застосована — аватар/маскот лишаються null.
  }

  const emailLocalPart = user.email?.split("@")[0] ?? "";
  const displayName = coreProfile?.full_name?.trim() || emailLocalPart || null;

  return {
    displayName,
    avatarUrl,
    avatarMascot,
    isTeacher: coreProfile?.role === "teacher",
    uiLang: coreProfile?.ui_lang ?? null,
  };
}

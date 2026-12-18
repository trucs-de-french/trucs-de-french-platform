"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";

export async function signIn(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const next = safeNextPath(formData.get("next") as string | null);

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(
      `/login?error=${encodeURIComponent(error.message)}${next ? `&next=${encodeURIComponent(next)}` : ""}`
    );
  }

  revalidatePath("/", "layout");
  redirect(next ?? "/cabinet");
}

export async function signUp(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const fullName = formData.get("fullName") as string;
  const next = safeNextPath(formData.get("next") as string | null);
  const nextQuery = next ? `&next=${encodeURIComponent(next)}` : "";

  if (password.length < 8) {
    redirect(
      `/register?error=${encodeURIComponent("Пароль має містити щонайменше 8 символів")}${nextQuery}`
    );
  }

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/confirm${next ? `?next=${encodeURIComponent(next)}` : ""}`,
    },
  });

  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}${nextQuery}`);
  }

  redirect(
    `/login?message=${encodeURIComponent("Перевірте пошту, щоб підтвердити реєстрацію")}${nextQuery}`
  );
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

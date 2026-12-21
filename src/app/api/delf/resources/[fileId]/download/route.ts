import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createResourceDownloadUrl } from "@/lib/delf/resources-storage";

export const runtime = "nodejs";

// Завантаження PDF зі спільної бібліотеки DELF (delf_resource_files,
// 0086) — сесійний клієнт студента/вчителя (НЕ service role): RLS сама
// вирішує видимість рядка (is_published + enrollment/рівень, or
// is_teacher()). "Не знайдено чи не видно" -> ОДНАКОВА 404 в обох
// випадках (жодного 403/401, що зрадило б саме існування рядка).
// storage_path НІКОЛИ не йде в тіло відповіді напряму — лише як вхід у
// createResourceDownloadUrl (R2, @/lib/delf/resources-storage; задача
// "move the file storage... to Cloudflare R2" — було Supabase Storage
// createSignedUrl), короткоживуче (60с) посилання, на яке ми 302-
// редіректимо.
export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return new NextResponse(null, { status: 404 });
  }

  const { data, error } = await supabase
    .from("delf_resource_files")
    .select("storage_path, file_name, is_published, delf_resource_blocks!inner(is_published)")
    .eq("id", fileId)
    .single();

  const block = data?.delf_resource_blocks as unknown as { is_published: boolean } | null;
  if (error || !data || !data.is_published || !block?.is_published) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const signedUrl = await createResourceDownloadUrl(data.storage_path as string, data.file_name as string, "attachment", 60);
    return NextResponse.redirect(signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error(`delf resources download: R2-підпис провалився для файлу ${fileId}:`, err);
    return new NextResponse(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

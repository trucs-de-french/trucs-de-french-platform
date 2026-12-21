import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DELF_RESOURCE_BUCKET } from "@/lib/delf/resources-types";

// Завантаження PDF зі спільної бібліотеки DELF (delf_resource_files,
// 0086) — сесійний клієнт студента/вчителя (НЕ service role): RLS сама
// вирішує видимість рядка (is_published + enrollment/рівень, or
// is_teacher()). "Не знайдено чи не видно" -> ОДНАКОВА 404 в обох
// випадках (жодного 403/401, що зрадило б саме існування рядка).
// storage_path НІКОЛИ не йде в тіло відповіді напряму — лише як вхід у
// createSignedUrl, короткоживуче (60с) посилання, на яке ми 302-редіректимо.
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

  const { data: signed, error: signError } = await supabase.storage
    .from(DELF_RESOURCE_BUCKET)
    .createSignedUrl(data.storage_path as string, 60, { download: data.file_name as string });

  if (signError || !signed) {
    return new NextResponse(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.redirect(signed.signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
}

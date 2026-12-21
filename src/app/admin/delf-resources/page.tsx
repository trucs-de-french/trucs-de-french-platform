import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth/require-teacher";
import { getResourceLibraryForAdmin } from "@/lib/delf/resources";
import { PageHeader } from "@/components/cabinet/page-header";
import { ResourcesPageClient } from "./resources-page-client";

export default async function DelfResourcesPage() {
  const session = await requireTeacher();
  if (!session) {
    redirect("/cabinet?error=" + encodeURIComponent("Доступ лише для викладача"));
  }

  const blocks = await getResourceLibraryForAdmin(session.supabase);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col lg:max-w-[1120px] lg:px-8">
      <PageHeader title="Матеріали DELF" subtitle="Спільна бібліотека. Студент бачить лише файли свого рівня." />
      <ResourcesPageClient initialBlocks={blocks} />
    </div>
  );
}

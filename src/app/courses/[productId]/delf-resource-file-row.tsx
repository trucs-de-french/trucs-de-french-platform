import { FileText, Download } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { StudentResourceFile } from "@/lib/delf/resources";

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

function resourceTitle(file: StudentResourceFile, lang: UiLang): string {
  if (lang === "fr") return file.titleFr || file.titleUk;
  if (lang === "en") return file.titleEn || file.titleUk;
  return file.titleUk;
}

// Рядок файлу бібліотеки — лишається звичайною (не "use client") функцією:
// завантаження йде через <a href> на /api/delf/resources/[fileId]/download
// (п.6 задачі), жодного client-side стану тут не треба. storage_path сюди
// взагалі не доходить — StudentResourceFile (lib/delf/resources.ts) його
// свідомо не містить.
export function DelfResourceFileRow({ file, lang }: { file: StudentResourceFile; lang: UiLang }) {
  return (
    <div className="delf-res-lib-file-row">
      <span className="delf-res-lib-file-icon" aria-hidden="true">
        <FileText size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="delf-res-lib-file-title truncate">{resourceTitle(file, lang)}</p>
        <p className="delf-res-lib-file-meta">
          {file.skill && <span className="delf-res-lib-skill-tag mr-1.5">{file.skill}</span>}
          {formatFileSize(file.sizeBytes)}
        </p>
      </div>
      <a href={`/api/delf/resources/${file.id}/download`} className="delf-res-lib-download-btn">
        <Download size={14} aria-hidden="true" />
        {t(lang, "delf.materials.library.download")}
      </a>
    </div>
  );
}

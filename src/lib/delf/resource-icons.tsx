import {
  Compass,
  BookOpen,
  Lightbulb,
  MessageCircle,
  Pencil,
  Link2,
  FileText,
  Headphones,
  Mic,
  type LucideIcon,
} from "lucide-react";
import type { DelfResourceIcon } from "./resources-types";

// Мапа 9 дозволених іконок блоку бібліотеки матеріалів DELF (CHECK у
// 0086_delf_resources.sql) на вже наявний у репозиторії набір (lucide-
// react) — використовується і адмінським пікером іконок, і (пізніше)
// студентською вкладкою "Матеріали", тому експортується окремо від
// admin-only коду.
export const DELF_RESOURCE_ICON_COMPONENTS: Record<DelfResourceIcon, LucideIcon> = {
  compass: Compass,
  books: BookOpen,
  bulb: Lightbulb,
  "message-circle": MessageCircle,
  pencil: Pencil,
  link: Link2,
  "file-text": FileText,
  headphones: Headphones,
  microphone: Mic,
};

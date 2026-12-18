"use client";

import { useState } from "react";
import { Link2, Check } from "lucide-react";
import { BUTTON_SECONDARY } from "@/lib/button-styles";

const RESET_MS = 2000;

// navigator.clipboard з текстарея-фолбеком — той самий принцип, що
// copyToClipboard в admin/notes/note-card.tsx (локальна копія, не спільний
// імпорт заради однієї функції).
async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // падаємо на фолбек нижче
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CopyTrialLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className={BUTTON_SECONDARY}
      onClick={async () => {
        const url = `${window.location.origin}${path}`;
        const ok = await copyToClipboard(url);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), RESET_MS);
        }
      }}
    >
      {copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
      {copied ? "Скопійовано" : "Копіювати посилання"}
    </button>
  );
}

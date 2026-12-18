// Валідація "next"-параметра (повернення після реєстрації/логіну/
// підтвердження email) — приймаємо лише внутрішні шляхи, щоб не дати
// зробити open redirect через ?next=https://evil.example.
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/")) return null;
  if (next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

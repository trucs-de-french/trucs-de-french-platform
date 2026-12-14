// Спільна обгортка над подією "saveform:done" (save-form.tsx диспетчерить
// її на самій формі одразу після завершення власного async action-виклику)
// — потрібна БУДЬ-ЯКІЙ зовнішній кнопці, що тригерить requestSubmit() на
// кількох формах одночасно (SceneStickyActions "Зберегти все",
// SceneBasicInfoSave — об'єднана кнопка картки "Основна інформація") і
// чекає, поки КОЖНА з них реально доробить свій запит: requestSubmit() сам
// по собі лише синхронно тригерить "submit", без жодного способу дізнатись,
// коли форма справді завершила асинхронну дію.
export function waitForFormSubmit(form: HTMLFormElement): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    function handleDone(e: Event) {
      form.removeEventListener("saveform:done", handleDone);
      const detail = (e as CustomEvent<{ ok: boolean; error?: string }>).detail;
      resolve({ ok: Boolean(detail?.ok), error: detail?.error });
    }
    form.addEventListener("saveform:done", handleDone);
  });
}

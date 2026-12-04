import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { NEWSLETTER_APPS_SCRIPT_URL } from "@/config/newsletter";

const RESPONSE_FRAME_NAME = "rennes-en-voix-newsletter-response";
const RESPONSE_MESSAGE_TYPE = "rennes-en-voix-newsletter-result";

type Notice = {
  kind: "loading" | "success" | "error";
  text: string;
};

type AppsScriptResponse = {
  type: typeof RESPONSE_MESSAGE_TYPE;
  status: "success" | "error";
  responseToken: string;
};

export function NewsletterSignup() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const submissionPending = useRef(false);
  const pendingResponseToken = useRef("");
  const responseTokenInput = useRef<HTMLInputElement>(null);
  const utmSourceInput = useRef<HTMLInputElement>(null);
  const utmMediumInput = useRef<HTMLInputElement>(null);
  const utmCampaignInput = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const isSubmitting = notice?.kind === "loading";

  const showSuccessToast = useCallback(() => {
    if (!submissionPending.current) return;
    submissionPending.current = false;
    pendingResponseToken.current = "";
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    formRef.current?.reset();
    setNotice(null);
    setToastVisible(true);
    if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastVisible(false);
      toastTimeoutRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    const handleResponse = (event: MessageEvent<unknown>) => {
      if (!submissionPending.current) return;
      let responseHost = "";
      try {
        responseHost = new URL(event.origin).hostname;
      } catch {
        return;
      }
      const trustedOrigin =
        event.origin === "https://script.google.com" ||
        (event.origin.startsWith("https://") && responseHost.endsWith(".googleusercontent.com"));
      if (!trustedOrigin) return;

      const response = event.data as Partial<AppsScriptResponse> | null;
      if (
        response?.type !== RESPONSE_MESSAGE_TYPE ||
        (response.status !== "success" && response.status !== "error") ||
        response.responseToken !== pendingResponseToken.current
      ) {
        return;
      }

      if (response.status === "success") {
        showSuccessToast();
      } else {
        submissionPending.current = false;
        pendingResponseToken.current = "";
        if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
        setNotice({ kind: "error", text: "L’inscription n’a pas pu être enregistrée. Réessayez plus tard." });
      }
    };

    window.addEventListener("message", handleResponse);
    return () => {
      window.removeEventListener("message", handleResponse);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
    };
  }, [showSuccessToast]);

  const handleResponseFrameLoad = () => {
    showSuccessToast();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!NEWSLETTER_APPS_SCRIPT_URL) {
      event.preventDefault();
      setNotice({
        kind: "error",
        text: "Le formulaire d’inscription n’est pas encore configuré. Votre adresse n’a pas été envoyée.",
      });
      return;
    }

    if (submissionPending.current) {
      event.preventDefault();
      return;
    }

    const responseToken = window.crypto.randomUUID();
    pendingResponseToken.current = responseToken;
    if (responseTokenInput.current) responseTokenInput.current.value = responseToken;
    const campaignParams = new URLSearchParams(window.location.search);
    if (utmSourceInput.current) utmSourceInput.current.value = campaignParams.get("utm_source")?.slice(0, 100) ?? "";
    if (utmMediumInput.current) utmMediumInput.current.value = campaignParams.get("utm_medium")?.slice(0, 100) ?? "";
    if (utmCampaignInput.current) utmCampaignInput.current.value = campaignParams.get("utm_campaign")?.slice(0, 100) ?? "";
    submissionPending.current = true;
    setNotice({ kind: "loading", text: "" });
    timeoutRef.current = window.setTimeout(() => {
      submissionPending.current = false;
      pendingResponseToken.current = "";
      timeoutRef.current = null;
      setNotice({ kind: "error", text: "Aucune confirmation reçue. Réessayez plus tard." });
    }, 20000);
  };

  const noticeRole = notice?.kind === "error" ? "alert" : "status";

  return (
    <section aria-labelledby="newsletter-title" className="mb-10 border-b border-border/70 pb-8">
      <h2 id="newsletter-title" className="text-center text-label">Recevoir les actualités</h2>
      <form
        ref={formRef}
        action={NEWSLETTER_APPS_SCRIPT_URL || undefined}
        method="post"
        target={RESPONSE_FRAME_NAME}
        onSubmit={handleSubmit}
        aria-busy={isSubmitting}
        className="relative mx-auto mt-4 flex max-w-5xl flex-col items-center justify-center gap-3 md:flex-row md:gap-6"
      >
        <label htmlFor="newsletter-email" className="sr-only">Votre adresse e-mail</label>
        <input ref={responseTokenInput} type="hidden" name="responseToken" value="" readOnly />
        <input ref={utmSourceInput} type="hidden" name="utm_source" value="" readOnly />
        <input ref={utmMediumInput} type="hidden" name="utm_medium" value="" readOnly />
        <input ref={utmCampaignInput} type="hidden" name="utm_campaign" value="" readOnly />
        <div className="flex w-full max-w-md flex-wrap justify-center gap-2">
          <input
            id="newsletter-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-describedby="newsletter-privacy newsletter-status"
            placeholder="Votre adresse e-mail"
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-foreground/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-festival-purple"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-festival-purple px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-festival-purple/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-festival-purple focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? "Envoi…" : "M’inscrire"}
          </button>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
        >
          <label htmlFor="newsletter-website">Ne pas renseigner ce champ</label>
          <input
            id="newsletter-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <p id="newsletter-privacy" className="max-w-lg text-center text-xs leading-relaxed text-foreground/70 md:text-left">
          En cliquant sur « M’inscrire », vous demandez à recevoir les actualités de Rennes en Voix par e-mail.
          Pour vous désinscrire ou demander la suppression de votre adresse, contactez-nous ou consultez notre{" "}
          <Link to="/confidentialite" className="underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-festival-purple">
            politique de confidentialité
          </Link>.
        </p>

        <p
          id="newsletter-status"
          role={noticeRole}
          aria-live={notice?.kind === "error" ? "assertive" : "polite"}
          aria-atomic="true"
          className="absolute left-0 top-full min-h-5 w-full pt-1 text-center text-xs font-medium text-foreground md:text-left"
        >
          {notice?.text ?? ""}
        </p>
      </form>
      <iframe
        name={RESPONSE_FRAME_NAME}
        title="Réponse du formulaire d’inscription à la newsletter"
        onLoad={handleResponseFrameLoad}
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
      />
      {toastVisible && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 whitespace-nowrap rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background shadow-xl"
        >
          Inscription envoyée, merci !
        </div>
      )}
    </section>
  );
}

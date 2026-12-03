import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { NEWSLETTER_APPS_SCRIPT_URL } from "@/config/newsletter";

const RESPONSE_FRAME_NAME = "rennes-en-voix-newsletter-response";
const RESPONSE_MESSAGE_TYPE = "rennes-en-voix-newsletter-result";
const TRUSTED_RESPONSE_ORIGINS = new Set([
  "https://script.google.com",
  "https://script.googleusercontent.com",
]);

type Notice = {
  kind: "loading" | "success" | "error";
  text: string;
};

type AppsScriptResponse = {
  type: typeof RESPONSE_MESSAGE_TYPE;
  status: "success" | "error";
};

export function NewsletterSignup() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const responseFrameRef = useRef<HTMLIFrameElement>(null);
  const submissionPending = useRef(false);
  const timeoutRef = useRef<number | null>(null);
  const isSubmitting = notice?.kind === "loading";

  useEffect(() => {
    const handleResponse = (event: MessageEvent<unknown>) => {
      if (!submissionPending.current) return;
      if (event.source !== responseFrameRef.current?.contentWindow) return;
      if (!TRUSTED_RESPONSE_ORIGINS.has(event.origin)) return;

      const response = event.data as Partial<AppsScriptResponse> | null;
      if (
        response?.type !== RESPONSE_MESSAGE_TYPE ||
        (response.status !== "success" && response.status !== "error")
      ) {
        return;
      }

      submissionPending.current = false;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;

      if (response.status === "success") {
        formRef.current?.reset();
        setNotice({ kind: "success", text: "Votre inscription est bien enregistrée. Merci !" });
      } else {
        setNotice({ kind: "error", text: "L’inscription n’a pas pu être enregistrée. Réessayez plus tard." });
      }
    };

    window.addEventListener("message", handleResponse);
    return () => {
      window.removeEventListener("message", handleResponse);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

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

    submissionPending.current = true;
    setNotice({ kind: "loading", text: "Envoi de votre inscription…" });
    timeoutRef.current = window.setTimeout(() => {
      submissionPending.current = false;
      timeoutRef.current = null;
      setNotice({ kind: "error", text: "Aucune confirmation reçue. Réessayez plus tard." });
    }, 20000);
  };

  const noticeRole = notice?.kind === "error" ? "alert" : "status";

  return (
    <section aria-labelledby="newsletter-title" className="space-y-3">
      <h2 id="newsletter-title" className="text-label">Recevoir les actualités</h2>
      <form
        ref={formRef}
        action={NEWSLETTER_APPS_SCRIPT_URL || undefined}
        method="post"
        target={RESPONSE_FRAME_NAME}
        onSubmit={handleSubmit}
        aria-busy={isSubmitting}
        className="relative space-y-2"
      >
        <label htmlFor="newsletter-email" className="sr-only">Votre adresse e-mail</label>
        <div className="flex flex-wrap gap-2">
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

        <p id="newsletter-privacy" className="text-xs leading-relaxed text-foreground/70">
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
          className="min-h-5 text-xs font-medium text-foreground"
        >
          {notice?.text ?? ""}
        </p>
      </form>
      <iframe
        ref={responseFrameRef}
        name={RESPONSE_FRAME_NAME}
        title="Réponse du formulaire d’inscription à la newsletter"
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
      />
    </section>
  );
}

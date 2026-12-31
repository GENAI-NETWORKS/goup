import { useEffect, useRef, useState } from "react";
import { api, errorText } from "./api";

export type DemoDetails = { domain?: string; date?: string; time?: string };

function TypedConfirmation({ message }: { message: string }) {
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(message.length);
      return;
    }
    setLength(0);
    const timer = window.setInterval(() => setLength(n => {
      if (n + 1 >= message.length) window.clearInterval(timer);
      return Math.min(n + 1, message.length);
    }), 25);
    return () => window.clearInterval(timer);
  }, [message]);
  return <p aria-label={message}><span aria-hidden="true">{message.slice(0, length)}</span></p>;
}

export function DemoBooking({ details }: { details: DemoDetails }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"form" | "loading" | "success">("form");
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "", city: "", institution: "", profile: "", domain: details.domain || "",
    date: details.date || "", time: details.time || "", confirmed: false
  });
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const update = (key: keyof typeof form, value: string | boolean) =>
    setForm(old => ({ ...old, [key]: value }));
  const close = () => { if (phase !== "loading") setOpen(false); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.confirmed || phase !== "form") return;
    setError("");
    setPhase("loading");
    try {
      await Promise.all([
        api("/student/demo-bookings", "POST", form),
        new Promise(resolve => setTimeout(resolve, 2000))
      ]);
      setPhase("success");
    } catch (err) {
      setError(errorText(err));
      setPhase("form");
    }
  }
  return (
    <>
      {details.domain && details.date && details.time && (
        <p className="demo-summary"><strong>Requested demo</strong> · {details.domain} · {details.date} · {details.time} IST</p>
      )}
      <button type="button" className="demo-open-btn" onClick={() => setOpen(true)}>
        {phase === "success" ? "View demo booking" : "Confirm Demo"}
      </button>
      {open && <dialog ref={dialog} className="demo-dialog" onCancel={e => { e.preventDefault(); close(); }}>
        <button type="button" className="demo-close" aria-label="Close booking" onClick={close} disabled={phase === "loading"}>×</button>
        {phase === "loading" ? (
          <div className="demo-result" role="status">
            <span className="demo-spinner" aria-hidden="true" />
            <h2>Booking your demo</h2><p>Please wait a moment.</p>
          </div>
        ) : phase === "success" ? (
          <div className="demo-result" role="status">
            <svg className="demo-tick" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <path className="demo-tick-box" d="M46 12H16a6 6 0 0 0-6 6v30a6 6 0 0 0 6 6h30a6 6 0 0 0 6-6V28" />
              <path className="demo-tick-check" pathLength="1" d="M19 31l11 12L58 10" />
            </svg>
            <h2>Demo session booked</h2>
            <TypedConfirmation message={`Your ${form.domain} demo is booked for ${form.date} at ${form.time} IST.`} />
            <button type="button" onClick={close}>Done</button>
          </div>
        ) : (
          <form onSubmit={submit} className="demo-form">
            <header><h2>Confirm your demo</h2><p>Review your session and enter your details.</p></header>
            <label>Full name<input required minLength={2} maxLength={100} value={form.name} onChange={e => update("name", e.target.value)} /></label>
            <label>City<input required minLength={2} maxLength={100} value={form.city} onChange={e => update("city", e.target.value)} /></label>
            <label>College or school name<input required minLength={2} maxLength={200} placeholder="Enter N/A if not applicable" value={form.institution} onChange={e => update("institution", e.target.value)} /></label>
            <label>Current profile<select required value={form.profile} onChange={e => update("profile", e.target.value)}>
              <option value="">Select profile</option>
              {["Student", "Working in IT", "Working in non-IT", "Fresher", "Other"].map(p => <option key={p}>{p}</option>)}
            </select></label>
            <label>Domain<input required minLength={2} maxLength={150} value={form.domain} onChange={e => update("domain", e.target.value)} /></label>
            <div className="demo-form-row">
              <label>Date<input type="date" required value={form.date} onChange={e => update("date", e.target.value)} /></label>
              <label>Time (IST)<input type="time" required value={form.time} onChange={e => update("time", e.target.value)} /></label>
            </div>
            <label className="demo-check"><input type="checkbox" required checked={form.confirmed} onChange={e => update("confirmed", e.target.checked)} />
              <span>I confirm the domain, date and time shown above.</span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={!form.confirmed}>Confirm booking</button>
          </form>
        )}
      </dialog>}
    </>
  );
}

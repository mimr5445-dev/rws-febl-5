"use client";

import { useState, type FormEvent } from "react";
import { Lock, LogOut } from "lucide-react";
import { libraryRequest, type LibrarySession } from "./library-client";

export function OwnerBar({ session, onChange }: { session: LibrarySession; onChange: (next: LibrarySession) => void }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!session.configured) {
    return <span className="lib-pill muted">وضع العرض فقط</span>;
  }

  if (session.owner) {
    return (
      <button
        className="lib-pill"
        onClick={async () => {
          const next = await libraryRequest<LibrarySession>("/api/library/session", "DELETE").catch(() => null);
          if (next) onChange(next);
        }}
      >
        <LogOut size={14} aria-hidden="true" /> خروج المالك
      </button>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const next = await libraryRequest<LibrarySession>("/api/library/session", "POST", { key });
      setKey("");
      setOpen(false);
      onChange(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر الدخول");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button className="lib-pill" onClick={() => setOpen(true)}>
        <Lock size={14} aria-hidden="true" /> دخول المالك
      </button>
    );
  }

  return (
    <form className="lib-login" onSubmit={submit}>
      <label className="sr-only" htmlFor="owner-key">
        مفتاح المالك
      </label>
      <input
        id="owner-key"
        type="password"
        autoComplete="current-password"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="مفتاح المالك"
        required
        autoFocus
      />
      <button type="submit" className="lib-btn" disabled={busy || !key}>
        {busy ? "…" : "دخول"}
      </button>
      {error ? (
        <p className="lib-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

"use client";
import { useActionState, useId, useState } from "react";
import { motion } from "framer-motion";
import { Send, Check, Loader2 } from "lucide-react";
import { subscribeAction, type FormState } from "@/app/(site)/actions";

export default function NewsletterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribeAction, { status: "idle", message: "" });
  const id = useId();
  // After a successful subscribe, the button shows "Check your inbox" until the reader types again,
  // so they can fix a typo or subscribe another address without reloading the page.
  const [editedAfter, setEditedAfter] = useState<FormState | null>(null);
  const edited = editedAfter === state;
  const done = state.status === "ok" && !edited;
  const onType = () => { if (state.status !== "idle" && !edited) setEditedAfter(state); };
  return (
    <form action={action} className="relative" noValidate>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
          <input id={`${id}-email`} type="email" name="email" placeholder="Enter your email" required autoComplete="email"
            aria-describedby={`${id}-msg`} aria-invalid={(state.status === "error" && !edited) || undefined}
            className="w-full px-5 py-4 bg-card rounded-full border-2 border-border focus:border-primary focus:outline-none transition-colors text-foreground placeholder:text-muted-foreground"
            onChange={onType} onFocus={onType} disabled={pending} />
        </div>
        <div className="sr-only" aria-hidden="true">
          <label htmlFor={`${id}-company`}>Leave this empty</label>
          <input id={`${id}-company`} name="company" tabIndex={-1} autoComplete="off" />
        </div>
        <motion.button type="submit" disabled={pending || done}
          whileHover={{ scale: !pending && !done ? 1.02 : 1 }} whileTap={{ scale: !pending && !done ? 0.98 : 1 }}
          className={`btn-primary flex items-center justify-center gap-2 min-w-[140px] ${done ? "bg-sage" : ""}`}>
          {!pending && !done && <>Subscribe<Send className="h-4 w-4" /></>}
          {pending && <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" />}
          {done && <>Check your inbox<Check className="h-4 w-4" /></>}
        </motion.button>
      </div>
      <p id={`${id}-msg`} role="status" aria-live="polite" className={`mt-3 text-sm ${state.status === "error" && !edited ? "text-destructive" : "text-muted-foreground"}`}>
        {edited ? "" : state.message}
      </p>
    </form>
  );
}

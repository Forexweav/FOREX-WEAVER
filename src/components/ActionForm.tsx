"use client";
import { createContext, useActionState, useContext } from "react";
import type { FormState } from "@/app/actions";

const ValuesCtx = createContext<Record<string, string> | undefined>(undefined);

type Props = {
  action: (prev: FormState, data: FormData) => Promise<FormState>;
  children: React.ReactNode;
  submit: string;
  danger?: boolean;
  encType?: string;
};

export function ActionForm({ action, children, submit, danger, encType }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} encType={encType} className="space-y-4" noValidate>
      <ValuesCtx.Provider value={state?.values}>{children}</ValuesCtx.Provider>
      <div aria-live="polite" className="space-y-1">
        {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{state.error}</p>}
        {state?.fieldErrors && Object.entries(state.fieldErrors).map(([k, v]) => v?.length ? <p key={k} className="text-sm text-red-700 dark:text-red-300">{k}: {v.join(", ")}</p> : null)}
        {state?.ok && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{state.ok}</p>}
      </div>
      <button className={danger ? "btn-danger w-full sm:w-auto" : "btn w-full sm:w-auto"} disabled={pending}>
        {pending ? "Please wait…" : submit}
      </button>
    </form>
  );
}

export function Field({ label, name, type = "text", autoComplete, defaultValue, required = true, hint, maxLength }: {
  label: string; name: string; type?: string; autoComplete?: string; defaultValue?: string; required?: boolean; hint?: string; maxLength?: number;
}) {
  const values = useContext(ValuesCtx);
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} defaultValue={values?.[name] ?? defaultValue} required={required} maxLength={maxLength} className="input" aria-describedby={hint ? `${name}-hint` : undefined} />
      {hint && <p id={`${name}-hint`} className="mt-1 text-xs text-slate-600 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, name, defaultValue, maxLength, rows = 3 }: { label: string; name: string; defaultValue?: string; maxLength?: number; rows?: number }) {
  const values = useContext(ValuesCtx);
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <textarea id={name} name={name} maxLength={maxLength} rows={rows} defaultValue={values?.[name] ?? defaultValue} className="input" />
    </div>
  );
}

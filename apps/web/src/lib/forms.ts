import { ApiError } from '@lms/api-client';
import { useState } from 'react';
import type { z, ZodTypeAny } from 'zod';

export type FieldErrors = Record<string, string | undefined>;

/** Validates with the same zod schema the API uses. Returns parsed data or per-field messages. */
export function validate<S extends ZodTypeAny>(
  schema: S,
  values: unknown,
): { data?: z.output<S>; errors: FieldErrors } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: {} };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '_form');
    errors[key] ??= issue.message;
  }
  return { errors };
}

/** Turns an API failure into a form-level message plus any per-field messages. */
export function apiErrors(err: unknown): { message: string; fields: FieldErrors; code?: string } {
  if (err instanceof ApiError) {
    const fields: FieldErrors = {};
    for (const [k, v] of Object.entries(err.fieldErrors)) fields[k] = v[0];
    if (err.status === 429 && !err.message.startsWith('Too many') && !err.message.startsWith('Please wait')) {
      return { message: 'Too many attempts. Please wait a minute and try again.', fields };
    }
    return { message: err.message, fields, code: err.code };
  }
  return { message: 'Could not reach the server. Check your connection and try again.', fields: {} };
}

/**
 * Form errors that follow the user's typing. Nothing shows until the first submit; after that each
 * field's message is worked out again on every change, so it disappears as soon as the field is
 * right. Messages from the server (e.g. "email already in use") stay until that field is changed.
 */
export function useLiveErrors(values: Record<string, unknown>, check: () => FieldErrors) {
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<{ errors: FieldErrors; at: Record<string, unknown> }>({ errors: {}, at: {} });
  const live = submitted ? check() : {};
  const fromServer = Object.fromEntries(
    Object.entries(server.errors).filter(([k]) => !(k in values) || values[k] === server.at[k]),
  );
  return {
    errors: { ...fromServer, ...withoutEmpty(live) } as FieldErrors,
    /** Call on submit: starts live checking and returns the current errors (empty = OK to send). */
    checkNow: (): FieldErrors => {
      setSubmitted(true);
      setServer({ errors: {}, at: {} });
      return withoutEmpty(check());
    },
    setServerErrors: (errors: FieldErrors) => setServer({ errors, at: { ...values } }),
  };
}

function withoutEmpty(e: FieldErrors): FieldErrors {
  return Object.fromEntries(Object.entries(e).filter(([, v]) => !!v));
}

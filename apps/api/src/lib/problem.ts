import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Problem } from "@itadakimath/contracts";

/** RFC 9457 problem details; `code` is a stable i18n key (docs/API_SPEC.md). */
export class HttpProblem extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: string,
    public title: string,
    public params?: Record<string, unknown>,
    public errors?: Problem["errors"],
  ) {
    super(title);
  }
}

export const problem = (status: ContentfulStatusCode, code: string, title: string, params?: Record<string, unknown>) =>
  new HttpProblem(status, code, title, params);

export function sendProblem(c: Context, p: HttpProblem) {
  const body: Problem = {
    type: `/problems/${p.code.replace(/\./g, "-")}`,
    title: p.title,
    status: p.status,
    code: p.code,
    ...(p.params ? { params: p.params } : {}),
    ...(p.errors ? { errors: p.errors } : {}),
  };
  return c.json(body, p.status, { "Content-Type": "application/problem+json" });
}

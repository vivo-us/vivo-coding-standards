import { ValidationError, type ValidationIssue } from "./errors.js";
import type { Request } from "express";
import type { z } from "zod";

const MAX_ISSUES = 20;

const invalid = (what: string, error: z.ZodError): ValidationError => {
  const issues: ValidationIssue[] = error.issues
    .slice(0, MAX_ISSUES)
    .map((i) => ({ path: i.path.join("."), message: i.message }));
  const listed = issues.map((i) => `${i.path}: ${i.message}`).join(", ");
  return new ValidationError(`Invalid request ${what}. ${listed}`, issues);
};

const validate =
  (what: "body" | "params" | "query") =>
  <T extends z.ZodType>(schema: T, req: Request): z.infer<T> => {
    const result = schema.safeParse(req[what]);
    if (!result.success) throw invalid(what, result.error);
    return result.data;
  };

export const validateBody = validate("body");
export const validateParams = validate("params");
export const validateQuery = validate("query");

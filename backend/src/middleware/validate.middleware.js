import { ApiError } from "../utils/ApiError.js";

/**
 * Zod validation middleware factory.
 * Compatible with Zod v3 and v4 error structures.
 * Usage: router.post("/signup", validate(signupSchema), signup)
 */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    let errors = ["Validation failed"];

    try {
      const zodError = result.error;
      if (zodError) {
        // Zod v4 and v3 both support .issues
        if (Array.isArray(zodError.issues) && zodError.issues.length > 0) {
          errors = zodError.issues.map((issue) => {
            const path = Array.isArray(issue.path) && issue.path.length > 0
              ? `${issue.path.join(".")}: `
              : "";
            return `${path}${issue.message || "Invalid value"}`;
          });
        }
        // Fallback: try .errors (Zod v3 alias)
        else if (Array.isArray(zodError.errors) && zodError.errors.length > 0) {
          errors = zodError.errors.map((e) =>
            typeof e === "string" ? e : e.message || "Invalid value"
          );
        }
        // Fallback: flatten (works in both v3 and v4)
        else if (typeof zodError.flatten === "function") {
          const flat = zodError.flatten();
          const formErrs = flat?.formErrors;
          const fieldErrs = flat?.fieldErrors;
          if (Array.isArray(formErrs) && formErrs.length > 0) {
            errors = formErrs;
          } else if (fieldErrs && typeof fieldErrs === "object") {
            errors = Object.entries(fieldErrs)
              .flatMap(([field, msgs]) =>
                Array.isArray(msgs) ? msgs.map((m) => `${field}: ${m}`) : []
              );
          }
        }
        // Last resort: use the error message itself
        else if (zodError.message) {
          errors = [zodError.message];
        }
      }
    } catch {
      // If any error parsing fails, use the default "Validation failed"
      errors = ["Validation failed"];
    }

    throw ApiError.badRequest("Validation failed", errors);
  }
  req.body = result.data; // Use the parsed/sanitized data
  next();
};

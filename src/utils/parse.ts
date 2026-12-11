import { z } from "zod";
import { HttpError } from "./http-error";

interface ParseOptions {
  userFacing?: boolean;
}

const inputAtPath = (input: unknown, path: PropertyKey[]): unknown =>
  path.reduce<unknown>((current, key) => {
    if (typeof current !== "object" || current === null) {
      return undefined;
    }
    return Reflect.get(current, key);
  }, input);

const formatIssue = (issue: z.ZodIssue, input: unknown): string => {
  const field = issue.path.map(String).join(".") || "Request";
  const missing = inputAtPath(input, issue.path) === undefined;

  switch (issue.code) {
    case "invalid_type":
      if (missing) {
        return `${field} is required`;
      }
      if (issue.expected === "object" || issue.expected === "array") {
        return `${field} must be an ${issue.expected}`;
      }
      if (issue.expected === "int") {
        return `${field} must be an integer`;
      }
      return `${field} must be a ${issue.expected}`;
    case "invalid_value":
      if (missing) {
        return `${field} is required`;
      }
      return issue.values.length > 1
        ? `${field} must be one of: ${issue.values.join(", ")}`
        : `${field} has an unsupported value`;
    case "invalid_format":
      if (issue.format === "email") {
        return `${field} must be a valid email address`;
      }
      if (issue.format === "url") {
        return `${field} must be a valid URL`;
      }
      if (issue.format === "regex") {
        if (field === "phone") {
          return `${field}: ${issue.message}`;
        }
        if (field === "pincode" || field === "location.pincode") {
          return `${field} must contain 5 to 10 digits`;
        }
        if (field === "currency") {
          return `${field} must be a three-letter uppercase code`;
        }
      }
      return `${field} has an invalid format`;
    case "too_small":
      if (issue.origin === "string") {
        const unit = issue.minimum === 1 ? "character" : "characters";
        return `${field} must contain at least ${issue.minimum} ${unit}`;
      }
      if (issue.origin === "number") {
        return issue.inclusive === false
          ? `${field} must be greater than ${issue.minimum}`
          : `${field} must be at least ${issue.minimum}`;
      }
      if (issue.origin === "array") {
        return `${field} must contain at least ${issue.minimum} items`;
      }
      return `${field} is below the minimum allowed value`;
    case "too_big":
      if (issue.origin === "string") {
        return `${field} must contain no more than ${issue.maximum} characters`;
      }
      if (issue.origin === "number") {
        return `${field} must be no more than ${issue.maximum}`;
      }
      if (issue.origin === "array") {
        return `${field} must contain no more than ${issue.maximum} items`;
      }
      return `${field} exceeds the maximum allowed value`;
    case "unrecognized_keys":
      return `${field} contains unsupported field(s): ${issue.keys.join(", ")}`;
    case "custom":
      return issue.message;
    default:
      return `${field}: ${issue.message}`;
  }
};

export const parse = <T>(
  schema: z.ZodType<T>,
  value: unknown,
  options: ParseOptions = {}
): T => {
  const result = schema.safeParse(value);
  if (!result.success) {
    const errors = result.error.issues
      .map((issue) =>
        options.userFacing
          ? formatIssue(issue, value)
          : `${issue.path.join(".") || "request"}: ${issue.message}`
      );
    throw new HttpError(
      400,
      options.userFacing
        ? "Please review the listed fields"
        : "Validation failed",
      errors
    );
  }
  return result.data;
};

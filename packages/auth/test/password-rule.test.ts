import { describe, expect, it } from "vitest";
import { ApiError } from "@rsvp/api-client";
import { passwordRuleOf } from "../src/index.js";

const invalid = (field: string, message: string): ApiError => new ApiError(422, "corr-test", { errors: [{ field, message }] });
const TWELVE = "doce letras!";

describe("passwordRuleOf (the rule a 422 on the new password names)", () => {
  it("reads Identity's PasswordPolicy messages: required, below or above its bounds, and the 72 bytes of bcrypt", () => {
    expect(passwordRuleOf(invalid("newPassword", "newPassword is required"), "")).toBe("required");
    expect(passwordRuleOf(invalid("newPassword", "newPassword must have between 12 and 128 characters"), "corta")).toBe("passwordShort");
    expect(passwordRuleOf(invalid("newPassword", "newPassword must have between 12 and 128 characters"), "a".repeat(129))).toBe("passwordLong");
    expect(passwordRuleOf(invalid("password", "password must not exceed 72 bytes"), "ñ".repeat(40))).toBe("passwordBytes");
  });

  it("takes the bounds from the server's answer, so a stricter policy there is never reported as a false reason", () => {
    expect(passwordRuleOf(invalid("newPassword", "newPassword must have between 16 and 128 characters"), TWELVE + "ab")).toBe("passwordShort");
  });

  it("counts characters like the server (code points), and states the whole policy when the message names no rule it knows", () => {
    expect(passwordRuleOf(invalid("newPassword", "rejected"), "🎉".repeat(19))).toBe("passwordBytes");
    expect(passwordRuleOf(invalid("newPassword", "rejected"), TWELVE)).toBe("passwordRule");
  });

  it("is null when the 422 is not about the new password", () => {
    expect(passwordRuleOf(invalid("resetToken", "expired"), TWELVE)).toBeNull();
    expect(passwordRuleOf(new Error("network"), TWELVE)).toBeNull();
  });
});

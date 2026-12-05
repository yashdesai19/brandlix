/** Same rule as the Auth settings (supabase/config.jsonc): 10+ characters with upper case, lower case and a digit. */
export const PASSWORD_HINT = "At least 10 characters, with upper- and lower-case letters and a number.";

export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return PASSWORD_HINT;
  if (password !== confirm) return "The two passwords don't match.";
  return null;
}

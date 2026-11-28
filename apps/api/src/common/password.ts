import { Matches } from 'class-validator';

/** At least 8 characters with a letter and a number. 72 is the most bcrypt can use. */
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PASSWORD_MESSAGE = 'Password must be 8 to 72 characters and contain both letters and numbers';

export const StrongPassword = () => Matches(PASSWORD_RE, { message: PASSWORD_MESSAGE });

const COMMON = new Set(['password1', 'password123', '12345678', '123456789', 'qwerty123', 'abcd1234', 'butchery123', 'admin1234', 'welcome123', 'pass1234']);

/** Things the pattern alone lets through: well-known passwords and the phone number itself. */
export function passwordProblem(password: string, phone?: string): string | null {
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return 'That password is too common. Choose another.';
  if (phone && password.replace(/\D/g, '').length >= 8 && phone.endsWith(password.replace(/\D/g, '').slice(-9))) {
    return 'Do not use your phone number as your password.';
  }
  return null;
}

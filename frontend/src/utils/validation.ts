/** Client-side checks mirrored by the backend (the backend remains the source of truth). */
export const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const PASSWORD_MIN = 8
export const isStrongPassword = (v: string) => /[A-Za-z]/.test(v) && /\d/.test(v)

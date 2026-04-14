const KEY = "maqola_pw_reset_token";

export function savePasswordResetToken(token) {
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    /* private mode / blocked */
  }
}

export function readPasswordResetToken() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export function clearPasswordResetToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

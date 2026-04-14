const prefix = import.meta.env.VITE_API_PREFIX ?? "/api";

function parseApiErrorText(text, statusText) {
  if (!text) return statusText || "Xatolik";
  try {
    const j = JSON.parse(text);
    if (Array.isArray(j.password_errors) && j.password_errors.length) {
      return j.password_errors.join(" ");
    }
    if (j.error) return String(j.error);
  } catch {
    /* not JSON */
  }
  return text.length > 800 ? `${text.slice(0, 800)}…` : text;
}

export async function postJson(path, body, timeoutMs) {
  const ms = timeoutMs != null ? timeoutMs : 150000;
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(`${prefix}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      credentials: "include",
    });
    const text = await res.text();
    if (!res.ok) throw new Error(parseApiErrorText(text, res.statusText));
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (e && e.name === "AbortError") {
      throw new Error(
        `So'rov ${ms / 1000} s ichida javob olmadi (timeout). Keyinroq urinib ko'ring.`
      );
    }
    throw e;
  } finally {
    clearTimeout(tid);
  }
}

export async function getJson(path, timeoutMs) {
  const ctrl = timeoutMs != null ? new AbortController() : null;
  const tid =
    timeoutMs != null
      ? setTimeout(() => ctrl.abort(), timeoutMs)
      : null;
  try {
    const res = await fetch(`${prefix}${path}`, {
      credentials: "include",
      signal: ctrl?.signal,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(parseApiErrorText(text, res.statusText));
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (e && e.name === "AbortError" && timeoutMs != null) {
      throw new Error(
        `So'rov ${timeoutMs / 1000} s ichida javob olmadi (timeout).`
      );
    }
    throw e;
  } finally {
    if (tid) clearTimeout(tid);
  }
}

export function registerUser(payload) {
  return postJson("/auth/register/", payload, 20000);
}

export function loginUser(payload) {
  return postJson("/auth/login/", payload, 15000);
}

export function updateProfile(payload) {
  return postJson("/auth/profile/", payload, 20000);
}

export function changePassword(payload) {
  return postJson("/auth/password/", payload, 20000);
}

export function requestPasswordReset(payload) {
  return postJson("/auth/password-reset/request/", payload, 15000);
}

export function verifyPasswordResetCode(payload) {
  return postJson("/auth/password-reset/verify-code/", payload, 15000);
}

export function confirmPasswordReset(payload) {
  return postJson("/auth/password-reset/confirm/", payload, 20000);
}

export function logoutUser() {
  return postJson("/auth/logout/", {}, 15000);
}

export function getCurrentUser() {
  return getJson("/auth/me/", 12000);
}

export async function uploadArticleImage(file, timeoutMs = 120000) {
  const ms = timeoutMs != null ? timeoutMs : 120000;
  const form = new FormData();
  form.append("file", file);
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(`${prefix}/media/upload/`, {
      method: "POST",
      body: form,
      credentials: "include",
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(parseApiErrorText(text, res.statusText));
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (e && e.name === "AbortError") {
      throw new Error(
        `So'rov ${ms / 1000} s ichida javob olmadi (timeout). Keyinroq urinib ko'ring.`
      );
    }
    throw e;
  } finally {
    clearTimeout(tid);
  }
}

/** Talks to the Laravel backend. Every call answers with data, or with { error, code } when something went wrong. Nothing throws. */
let token = null;
let onSignedOut = () => {};
export const setToken = (t) => (token = t);
export const whenSignedOut = (fn) => (onSignedOut = fn);

// PHP sends an empty object as []. These are always objects.
const objects = new Set(["options", "at", "from", "seo", "texts", "images", "swatches", "social", "menus", "about", "home"]);
function revive(key, v) {
  if (!Array.isArray(v) || v.length) return v;
  return objects.has(key) || (key === "specs" && this.variants) ? {} : v;
}

async function call(method, path, body) {
  const form = body instanceof FormData;
  let res, data;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form ? body : body && JSON.stringify(body),
    });
    data = JSON.parse(await res.text(), revive);
  } catch {
    return { error: "We cannot reach the server. Check your internet and try again.", code: "offline" };
  }
  if (res.ok) return data;
  if (res.status === 401 && token) onSignedOut();
  return { ...data, error: data?.error || data?.message || "Something went wrong. Please try again.", status: res.status };
}

export const api = {
  get: (path) => call("GET", path),
  post: (path, body = {}) => call("POST", path, body),
  patch: (path, body) => call("PATCH", path, body),
  del: (path) => call("DELETE", path),
  photo: (path, blob, name) => call("POST", path, api.form(blob, name)),
  form: (blob, name) => {
    const form = new FormData();
    form.append("file", blob, name.replace(/\.\w+$/, "") + ".webp");
    return form;
  },
};

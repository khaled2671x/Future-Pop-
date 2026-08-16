/**
 * api.js — thin fetch wrapper around the Flask backend.
 *
 * The frontend is now served BY the same Flask app that serves the API
 * (see backend/app.py + backend/routes/pages.py), so every request uses a
 * relative path. No base URL / origin / port needs to be configured.
 */

async function apiGet(path) {
  let res;
  try {
    res = await fetch(path);
  } catch (networkErr) {
    throw new Error(
      "Could not reach the backend. Make sure the Flask server is running."
    );
  }

  let body;
  try {
    body = await res.json();
  } catch (parseErr) {
    throw new Error("Backend returned an invalid response.");
  }

  if (!res.ok || body.success === false) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }

  return body.data;
}

const Api = {
  dashboard: () => apiGet("/api/dashboard"),
  governorates: () => apiGet("/api/governorates"),
  governorate: (slug) => apiGet(`/api/governorates/${encodeURIComponent(slug)}`),
  predictions: (slug) => apiGet(`/api/predictions/${encodeURIComponent(slug)}`),
  services: (slug) => apiGet(`/api/services/${encodeURIComponent(slug)}`),
};

/* ---------------------------------------------------------------------- */
/* Shared formatting + small DOM helpers used across pages                */
/* ---------------------------------------------------------------------- */

function fmtNum(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return Math.round(n).toLocaleString("en-US");
}

function fmtPct(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return (n * 100).toFixed(digits) + "%";
}

function fmtDensity(n) {
  if (n === null || n === undefined) return "—";
  return fmtNum(n) + " /km²";
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c === null || c === undefined) return;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

function showLoading(container, message = "Loading data from the original model…") {
  container.innerHTML = "";
  container.appendChild(
    el("div", { class: "loading" }, [
      el("div", { class: "skeleton-spinner" }),
      el("span", {}, message),
    ])
  );
}

function showError(container, message) {
  container.innerHTML = "";
  container.appendChild(
    el("div", { class: "error-box" }, [
      el("div", { class: "error-title" }, "Unable to load data"),
      el("div", { class: "error-msg" }, message || "Please make sure the server is running and try again."),
    ])
  );
}

/* Governorate detail pages are served at /governorates/<slug>. */
function govHref(slug) {
  return `/governorates/${encodeURIComponent(slug)}`;
}

/* Reads the current governorate slug out of the URL path, e.g.
   /governorates/cairo -> "cairo". Falls back to the data-slug attribute
   Flask renders onto #content on the detail page. */
function slugFromPath() {
  const match = window.location.pathname.match(/^\/governorates\/([^/]+)\/?$/);
  if (match) return decodeURIComponent(match[1]);
  const contentEl = document.getElementById("content");
  if (contentEl && contentEl.dataset && contentEl.dataset.slug) {
    return contentEl.dataset.slug;
  }
  return null;
}

/* Optional deep-link support for the Predictions and Services pages, e.g.
   /predictions?g=cairo or /services?g=cairo pre-selects a governorate. */
function slugFromQuery() {
  const params = new URLSearchParams(window.location.search);
  return params.get("g");
}

/* Shown inside a chart-wrap in place of a canvas when Chart.js couldn't be
   loaded (e.g. the CDN is blocked on the network). The rest of the page
   (stats, tables) still renders normally — only the chart is skipped. */
function chartUnavailableNotice() {
  return el("div", { class: "chart-unavailable" }, [
    el("div", { class: "chart-unavailable-title" }, "Chart couldn't load"),
    el(
      "div",
      { class: "chart-unavailable-msg" },
      "The charting library didn't load from the network. The numbers below are still accurate — only this chart is affected."
    ),
  ]);
}

/* Renders a Density / Growth / Risk classification value (from
   gov.Density_State, gov.Growth_Rate_State, gov.Risk_State) as a colored
   pill, e.g. stateBadge("Crowded") -> <span class="state-badge state-crowded">Crowded</span> */
function stateBadge(value) {
  if (!value) return el("span", { class: "state-badge" }, "—");
  const cls = "state-" + String(value).trim().toLowerCase().replace(/\s+/g, "-");
  return el("span", { class: `state-badge ${cls}` }, value.trim());
}

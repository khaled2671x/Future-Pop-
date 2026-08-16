let ALL_GOVS = [];
let currentView = "cards";
let currentType = "all";
let currentSearch = "";
let sortKey = "population_2026";
let sortDir = "desc";

const content = document.getElementById("content");

async function init() {
  showLoading(content, "Loading governorates from the model…");
  try {
    ALL_GOVS = await Api.governorates();
    render();
  } catch (e) {
    showError(content, e.message);
  }
}

document.getElementById("search").addEventListener("input", (e) => {
  currentSearch = e.target.value.trim().toLowerCase();
  render();
});

document.getElementById("typeFilters").addEventListener("click", (e) => {
  const btn = e.target.closest(".chip");
  if (!btn) return;
  document.querySelectorAll("#typeFilters .chip").forEach((c) => c.classList.remove("active"));
  btn.classList.add("active");
  currentType = btn.dataset.type;
  render();
});

document.querySelectorAll(".view-toggle .chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".view-toggle .chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    currentView = btn.dataset.view;
    render();
  });
});

function filteredSorted() {
  let list = ALL_GOVS.filter((g) => {
    const matchesType = currentType === "all" || g.type.trim() === currentType;
    const matchesSearch =
      !currentSearch ||
      g.name.toLowerCase().includes(currentSearch) ||
      g.capital.toLowerCase().includes(currentSearch);
    return matchesType && matchesSearch;
  });

  list = list.slice().sort((a, b) => {
    let va = a[sortKey];
    let vb = b[sortKey];
    if (typeof va === "string") { va = va.toLowerCase(); vb = vb.toLowerCase(); }
    if (va < vb) return sortDir === "asc" ? -1 : 1;
    if (va > vb) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  return list;
}

function render() {
  const list = filteredSorted();
  content.innerHTML = "";

  if (list.length === 0) {
    content.appendChild(el("div", { class: "empty" }, "No governorates match your search/filter."));
    return;
  }

  if (currentView === "cards") renderCards(list);
  else renderTable(list);
}

function renderCards(list) {
  const grid = el("div", { class: "grid cards" });
  list.forEach((g) => {
    grid.appendChild(
      el("a", { href: govHref(g.slug), class: "gov-card" }, [
        el("div", { class: "top" }, [
          el("div", {}, [
            el("div", { class: "name" }, g.name.trim()),
            el("div", { class: "capital" }, `Capital · ${g.capital.trim()}`),
          ]),
          el("span", { class: `badge ${g.type.trim()}` }, g.type.trim()),
        ]),
        el("div", { class: "metrics" }, [
          metric("Population '26", fmtNum(g.population_2026)),
          metric("Density", fmtDensity(g.population_density)),
          metric("Growth rate", fmtPct(g.latest_growth_rate)),
          metric("Area", fmtNum(g.area) + " km²"),
        ]),
        el("div", { class: "classification-row", style: "margin: 12px 0 0" }, [
          el("div", { class: "classification-item" }, ["Risk:", stateBadge(g.risk_state)]),
        ]),
      ])
    );
  });
  content.appendChild(grid);
}

function metric(k, v) {
  return el("div", { class: "metric" }, [
    el("div", { class: "k" }, k),
    el("div", { class: "v" }, v),
  ]);
}

const COLUMNS = [
  { key: "name", label: "Governorate" },
  { key: "capital", label: "Capital" },
  { key: "type", label: "Type" },
  { key: "area", label: "Area (km²)" },
  { key: "population_2026", label: "Population '26" },
  { key: "population_density", label: "Density" },
  { key: "latest_growth_rate", label: "Growth rate" },
  { key: "risk_state", label: "Risk" },
];

function renderTable(list) {
  const table = el("table", { class: "data-table" });
  const thead = el("thead", {}, [
    el(
      "tr",
      {},
      COLUMNS.map((c) =>
        el("th", { onclick: () => toggleSort(c.key) }, c.label + sortIndicator(c.key))
      )
    ),
  ]);

  const tbody = el(
    "tbody",
    {},
    list.map((g) =>
      el(
        "tr",
        { onclick: () => (window.location.href = govHref(g.slug)) },
        [
          el("td", { class: "name-cell", "data-label": "Governorate" }, g.name.trim()),
          el("td", { "data-label": "Capital" }, g.capital.trim()),
          el("td", { "data-label": "Type" }, el("span", { class: `badge ${g.type.trim()}` }, g.type.trim())),
          el("td", { class: "num", "data-label": "Area (km²)" }, fmtNum(g.area)),
          el("td", { class: "num", "data-label": "Population '26" }, fmtNum(g.population_2026)),
          el("td", { class: "num", "data-label": "Density" }, fmtDensity(g.population_density)),
          el("td", { class: "num", "data-label": "Growth rate" }, fmtPct(g.latest_growth_rate)),
          el("td", { "data-label": "Risk" }, stateBadge(g.risk_state)),
        ]
      )
    )
  );

  table.appendChild(thead);
  table.appendChild(tbody);
  content.appendChild(el("div", { class: "card" }, table));
}

function sortIndicator(key) {
  if (key !== sortKey) return "";
  return sortDir === "asc" ? " ↑" : " ↓";
}

function toggleSort(key) {
  if (sortKey === key) {
    sortDir = sortDir === "asc" ? "desc" : "asc";
  } else {
    sortKey = key;
    sortDir = "desc";
  }
  render();
}

init();

import { STORE_LINKS } from "./config.js";

const PLACEHOLDER_TOKEN = /\b(todo|tbd|placeholder|replace[-_ ]?me)\b/i;
const PLACEHOLDER_HOSTS = new Set([
  "example.com",
  "www.example.com",
  "example.org",
  "www.example.org",
]);

const STRINGS = {
  de: {
    locale: "de-DE",
    loading: "Aktuelle Werte werden geladen ...",
    errorTitle: "Live-Daten konnten nicht geladen werden.",
    errorHint: "Die Vorschau braucht die Wasserspiegel-API. Bitte versuche es gleich noch einmal.",
    retry: "Erneut versuchen",
    empty: "Für diese Station liegt gerade kein aktueller Messwert vor.",
    noHistory: "Für die letzten zehn Tage liegt kein Verlauf vor.",
    notAvailable: "nicht verfügbar",
    kmFromSource: "km ab Quelle",
    currentLevel: "Aktueller Pegel",
    change1d: "1-Tag-Änderung",
    change3d: "3-Tage-Änderung",
    measured: "Gemessen",
    chartTitle: "10-Tage-Verlauf",
    chartCaption: (water, name) =>
      `10-Tage-Verlauf: ${water}, ${name}, in Zentimetern.`,
    chartSummary: (count, min, max, latest, unit) =>
      `${count} Messwerte zwischen ${min} und ${max} ${unit}, zuletzt ${latest} ${unit}.`,
    tableSummary: "Messwerte als Tabelle",
    tableTime: "Zeit",
    tableValue: (unit) => `Pegel (${unit})`,
  },
  en: {
    locale: "en-GB",
    loading: "Loading current readings ...",
    errorTitle: "Live data could not be loaded.",
    errorHint: "The preview needs the Wasserspiegel API. Please try again in a moment.",
    retry: "Try again",
    empty: "There is no current reading for this station right now.",
    noHistory: "There is no history for the last ten days.",
    notAvailable: "not available",
    kmFromSource: "km from source",
    currentLevel: "Current level",
    change1d: "1-day change",
    change3d: "3-day change",
    measured: "Measured",
    chartTitle: "10-day history",
    chartCaption: (water, name) =>
      `10-day history: ${water}, ${name}, in centimetres.`,
    chartSummary: (count, min, max, latest, unit) =>
      `${count} readings between ${min} and ${max} ${unit}, latest ${latest} ${unit}.`,
    tableSummary: "Readings as a table",
    tableTime: "Time",
    tableValue: (unit) => `Level (${unit})`,
  },
};

export function getStoreLinkState(value) {
  if (typeof value !== "string") return { kind: "coming-soon" };

  const raw = value.trim();
  if (!raw || PLACEHOLDER_TOKEN.test(raw)) return { kind: "coming-soon" };

  let url;
  try {
    url = new URL(raw);
  } catch {
    return { kind: "coming-soon" };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { kind: "coming-soon" };
  }

  if (PLACEHOLDER_HOSTS.has(url.hostname.toLowerCase())) {
    return { kind: "coming-soon" };
  }

  return { kind: "link", href: url.href };
}

export function configureStoreLinks(doc = document, links = STORE_LINKS) {
  for (const slot of doc.querySelectorAll("[data-store-link]")) {
    const key = slot.getAttribute("data-store-link");
    const label = slot.getAttribute("data-link-label") || key || "Link";
    const comingSoon = slot.getAttribute("data-coming-soon") || "Coming soon";
    const state = getStoreLinkState(links?.[key]);

    slot.replaceChildren();
    slot.classList.toggle("store-slot--available", state.kind === "link");
    slot.classList.toggle("store-slot--coming-soon", state.kind !== "link");

    if (state.kind === "link") {
      const anchor = doc.createElement("a");
      anchor.href = state.href;
      anchor.textContent = label;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      slot.append(anchor);
    } else {
      const span = doc.createElement("span");
      span.textContent = comingSoon;
      slot.append(span);
    }
  }
}

function translationsFor(doc) {
  const lang = (doc?.documentElement?.lang || "de").toLowerCase();
  return lang.startsWith("en") ? STRINGS.en : STRINGS.de;
}

function element(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgElement(doc, tag, attributes = {}, text) {
  const node = doc.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, String(value));
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatNumber(value, locale, options = {}) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    ...options,
  }).format(value);
}

function formatDelta(value, unit, locale, notAvailable) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return notAvailable;
  }
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: "always",
  }).format(value);
  return `${formatted} ${unit}`;
}

function formatDateTime(timestamp, locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(timestamp));
}

function formatChartDate(timestamp, locale) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Berlin",
  }).format(new Date(timestamp));
}

function formatTableTime(timestamp, locale) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  }).format(new Date(timestamp));
}

function isValidPreviewData(data) {
  if (!data || typeof data !== "object") return false;

  const station = data.station;
  if (
    !station ||
    typeof station.name !== "string" ||
    typeof station.water !== "string" ||
    typeof station.km !== "number" ||
    !Number.isFinite(station.km)
  ) {
    return false;
  }

  if (data.latest !== null) {
    if (
      !data.latest ||
      typeof data.latest !== "object" ||
      typeof data.latest.value !== "number" ||
      !Number.isFinite(data.latest.value) ||
      typeof data.latest.timestamp !== "string"
    ) {
      return false;
    }
  }

  return Boolean(
    data.trend &&
      typeof data.trend === "object" &&
      Array.isArray(data.observations),
  );
}

function hideGauge(doc) {
  const gauge = doc.querySelector("[data-gauge]");
  if (gauge) gauge.hidden = true;
}

function updateGauge(doc, data, locale) {
  const gauge = doc.querySelector("[data-gauge]");
  if (!gauge || !data.latest) {
    hideGauge(doc);
    return;
  }

  const values = data.observations
    .map((item) => item.value)
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  values.push(data.latest.value);

  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }

  const maxLabel = doc.querySelector("[data-gauge-max]");
  const midLabel = doc.querySelector("[data-gauge-mid]");
  const minLabel = doc.querySelector("[data-gauge-min]");
  const marker = doc.querySelector("[data-gauge-marker]");
  if (!maxLabel || !midLabel || !minLabel || !marker) return;

  maxLabel.textContent = formatNumber(Math.round(max), locale, {
    maximumFractionDigits: 0,
  });
  midLabel.textContent = formatNumber(Math.round((max + min) / 2), locale, {
    maximumFractionDigits: 0,
  });
  minLabel.textContent = formatNumber(Math.round(min), locale, {
    maximumFractionDigits: 0,
  });

  maxLabel.style.top = "8%";
  midLabel.style.top = "50%";
  minLabel.style.top = "92%";

  const ratio = Math.min(1, Math.max(0, (max - data.latest.value) / (max - min)));
  marker.style.top = `${8 + ratio * 84}%`;
  gauge.hidden = false;
}

function stationHeader(doc, data, locale, t) {
  const header = element(doc, "div", "preview-station");
  header.append(
    element(doc, "span", "preview-name", data.station.name),
    element(doc, "span", "preview-water", data.station.water),
    element(
      doc,
      "span",
      "preview-meta",
      `${formatNumber(data.station.km, locale)} ${t.kmFromSource}`,
    ),
  );
  return header;
}

function buildChart(doc, data, locale, t) {
  const points = data.observations
    .map((item) => ({
      ms: Date.parse(item.timestamp),
      timestamp: item.timestamp,
      value: item.value,
    }))
    .filter(
      (point) =>
        Number.isFinite(point.ms) &&
        typeof point.value === "number" &&
        Number.isFinite(point.value),
    )
    .sort((a, b) => a.ms - b.ms);

  if (points.length === 0) return null;

  const width = 600;
  const height = 220;
  const left = 46;
  const right = 12;
  const top = 16;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const rawMin = Math.min(...points.map((point) => point.value));
  const rawMax = Math.max(...points.map((point) => point.value));
  let min = rawMin;
  let max = rawMax;
  if (min === max) {
    min -= 1;
    max += 1;
  }

  const xMin = points[0].ms;
  const xMax = points[points.length - 1].ms;
  const xSpan = xMax - xMin || 1;
  const x = (ms) => left + ((ms - xMin) / xSpan) * plotWidth;
  const y = (value) => top + ((max - value) / (max - min)) * plotHeight;

  const unit = data.latest?.unit || "cm";
  const latest = data.latest?.value ?? points[points.length - 1].value;
  const summaryText = t.chartSummary(
    points.length,
    formatNumber(rawMin, locale),
    formatNumber(rawMax, locale),
    formatNumber(latest, locale),
    unit,
  );

  const figure = element(doc, "figure", "chart");
  const caption = element(
    doc,
    "figcaption",
    undefined,
    t.chartCaption(data.station.water, data.station.name),
  );
  figure.append(caption);

  const svg = svgElement(doc, "svg", {
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-labelledby": "chart-title chart-desc",
    focusable: "false",
  });
  svg.append(
    svgElement(doc, "title", { id: "chart-title" }, t.chartTitle),
    svgElement(doc, "desc", { id: "chart-desc" }, summaryText),
  );

  for (const tick of [max, (max + min) / 2, min]) {
    const tickY = y(tick);
    svg.append(
      svgElement(doc, "line", {
        x1: left,
        x2: width - right,
        y1: tickY,
        y2: tickY,
        class: "chart-grid",
      }),
      svgElement(
        doc,
        "text",
        {
          x: left - 8,
          y: tickY + 4,
          "text-anchor": "end",
          "font-size": "11",
        },
        formatNumber(tick, locale, { maximumFractionDigits: 0 }),
      ),
    );
  }

  const xTicks = [...new Set([xMin, Math.round((xMin + xMax) / 2), xMax])];
  xTicks.forEach((tick, index) => {
    const anchor =
      index === 0 ? "start" : index === xTicks.length - 1 ? "end" : "middle";
    svg.append(
      svgElement(
        doc,
        "text",
        {
          x: x(tick),
          y: height - 8,
          "text-anchor": anchor,
          "font-size": "11",
        },
        formatChartDate(tick, locale),
      ),
    );
  });

  const pathData = points
    .map((point, index) => {
      const command = index === 0 ? "M" : "L";
      return `${command}${x(point.ms).toFixed(1)} ${y(point.value).toFixed(1)}`;
    })
    .join(" ");
  svg.append(svgElement(doc, "path", { d: pathData, class: "chart-line" }));
  figure.append(svg);

  figure.append(element(doc, "p", "chart-summary", summaryText));

  const details = element(doc, "details", "data-table");
  details.append(element(doc, "summary", undefined, t.tableSummary));

  const tableWrap = element(doc, "div", "table-wrap");
  const table = element(doc, "table");
  table.setAttribute("aria-label", t.chartTitle);
  table.append(element(doc, "caption", "visually-hidden", t.chartTitle));

  const thead = element(doc, "thead");
  const headRow = element(doc, "tr");
  const timeHeader = element(doc, "th", undefined, t.tableTime);
  timeHeader.scope = "col";
  const valueHeader = element(doc, "th", undefined, t.tableValue(unit));
  valueHeader.scope = "col";
  headRow.append(timeHeader, valueHeader);
  thead.append(headRow);
  table.append(thead);

  const tbody = element(doc, "tbody");
  for (const point of points) {
    const row = element(doc, "tr");
    const timeCell = element(doc, "td");
    const time = element(doc, "time", undefined, formatTableTime(point.timestamp, locale));
    time.dateTime = point.timestamp;
    timeCell.append(time);
    const valueCell = element(doc, "td", undefined, formatNumber(point.value, locale));
    row.append(timeCell, valueCell);
    tbody.append(row);
  }
  table.append(tbody);
  tableWrap.append(table);
  details.append(tableWrap);
  figure.append(details);

  return figure;
}

function renderLoading(doc, region, t) {
  hideGauge(doc);
  region.dataset.state = "loading";
  region.replaceChildren(
    element(doc, "p", "preview-status", t.loading),
  );
  const status = region.firstElementChild;
  status.dataset.previewState = "loading";
  status.setAttribute("role", "status");
}

function renderError(doc, region, t, onRetry) {
  hideGauge(doc);
  region.dataset.state = "error";
  const box = element(doc, "div", "preview-error");
  box.dataset.previewState = "error";
  box.setAttribute("role", "alert");
  box.append(
    element(doc, "p", undefined, t.errorTitle),
    element(doc, "p", undefined, t.errorHint),
  );
  const button = element(doc, "button", "retry-button", t.retry);
  button.type = "button";
  button.addEventListener("click", () => {
    onRetry();
  });
  box.append(button);
  region.replaceChildren(box);
}

function renderEmpty(doc, region, data, locale, t) {
  hideGauge(doc);
  region.dataset.state = "empty";
  const box = element(doc, "div", "preview-empty");
  box.dataset.previewState = "empty";
  box.append(
    stationHeader(doc, data, locale, t),
    element(doc, "p", undefined, t.empty),
  );
  region.replaceChildren(box);
}

function renderPopulated(doc, region, data, locale, t) {
  const unit = data.latest.unit || "cm";
  const result = element(doc, "div", "preview-result");
  result.dataset.previewState = "loaded";

  result.append(stationHeader(doc, data, locale, t));

  const reading = element(doc, "div", "preview-reading");
  reading.append(
    element(doc, "span", "preview-value", formatNumber(data.latest.value, locale)),
    element(doc, "span", "preview-unit", unit),
  );
  result.append(reading, element(doc, "p", "preview-caption", t.currentLevel));

  const trends = element(doc, "dl", "preview-trends");
  for (const [label, value] of [
    [t.change1d, data.trend.p1d],
    [t.change3d, data.trend.p3d],
  ]) {
    const item = element(doc, "div");
    item.append(
      element(doc, "dt", undefined, label),
      element(
        doc,
        "dd",
        undefined,
        formatDelta(value, unit, locale, t.notAvailable),
      ),
    );
    trends.append(item);
  }
  result.append(trends);

  const measured = element(doc, "p", "preview-time");
  const time = element(
    doc,
    "time",
    undefined,
    `${t.measured}: ${formatDateTime(data.latest.timestamp, locale)}`,
  );
  time.dateTime = data.latest.timestamp;
  measured.append(time);
  result.append(measured);

  if (data.observations.length > 0) {
    const chart = buildChart(doc, data, locale, t);
    if (chart) result.append(chart);
  } else {
    result.append(element(doc, "p", "preview-note", t.noHistory));
  }

  region.dataset.state = "loaded";
  region.replaceChildren(result);
  updateGauge(doc, data, locale);
}

export async function loadPreview(doc = document, fetchImpl = fetch) {
  const region = doc.querySelector("[data-preview-region]");
  if (!region) return;

  const t = translationsFor(doc);
  renderLoading(doc, region, t);

  try {
    const response = await fetchImpl("/api/preview", {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Preview request failed with ${response.status}`);

    const data = await response.json();
    if (!isValidPreviewData(data)) throw new Error("Invalid preview data");

    if (!data.latest) {
      renderEmpty(doc, region, data, t.locale, t);
      return;
    }

    renderPopulated(doc, region, data, t.locale, t);
  } catch {
    renderError(doc, region, t, () => {
      loadPreview(doc, fetchImpl);
    });
  }
}

export function init(doc = document) {
  configureStoreLinks(doc);
  loadPreview(doc);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
}

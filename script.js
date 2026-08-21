/* =========================================================================
   FRAUD GUARD AI — Application Logic
   Sections: Config → Navigation → API Status → Risk Slider →
             Form Validation → Prediction Request → Result Rendering
   ========================================================================= */

"use strict";

/* =========================================================================
   1. CONFIGURATION
   Replace these two constants with your deployed FastAPI endpoints.
   ========================================================================= */
const API_URL = "https://fraud-detection.fastapicloud.dev/predict";
const API_HEALTH_URL = "https://fraud-detection.fastapicloud.dev/"; // used for the connectivity check

const DETECTION_THRESHOLD = 0.4; // 40% — must match the backend's configured fraud_threshold.pkl

/* =========================================================================
   2. NAVIGATION
   ========================================================================= */
const PAGE_TITLES = {
  dashboard: "Dashboard",
  check: "Transaction Check",
  analytics: "Analytics",
  about: "About",
  status: "API Status"
};

const navItems = document.querySelectorAll(".nav-item");
const pages = document.querySelectorAll(".page");
const topbarTitle = document.getElementById("topbarTitle");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const hamburgerBtn = document.getElementById("hamburgerBtn");

function goToPage(pageId) {
  if (!PAGE_TITLES[pageId]) return;

  pages.forEach((p) => p.classList.remove("is-active"));
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add("is-active");

  navItems.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.page === pageId);
  });

  topbarTitle.textContent = PAGE_TITLES[pageId];
  closeMobileSidebar();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => goToPage(btn.dataset.page));
});

// "Analyze Transaction" / "View Analytics" hero buttons
document.querySelectorAll("[data-goto]").forEach((btn) => {
  btn.addEventListener("click", () => goToPage(btn.dataset.goto));
});

function openMobileSidebar() {
  sidebar.classList.add("is-open");
  sidebarOverlay.classList.add("is-visible");
  hamburgerBtn.classList.add("is-open");
  hamburgerBtn.setAttribute("aria-expanded", "true");
}
function closeMobileSidebar() {
  sidebar.classList.remove("is-open");
  sidebarOverlay.classList.remove("is-visible");
  hamburgerBtn.classList.remove("is-open");
  hamburgerBtn.setAttribute("aria-expanded", "false");
}
hamburgerBtn.addEventListener("click", () => {
  sidebar.classList.contains("is-open") ? closeMobileSidebar() : openMobileSidebar();
});
sidebarOverlay.addEventListener("click", closeMobileSidebar);

/* =========================================================================
   3. API STATUS CHECK
   ========================================================================= */
const statusTargets = {
  dot: [
    document.getElementById("mobileStatusDot"),
    document.getElementById("sidebarStatusDot"),
    document.getElementById("topbarStatusDot")
  ],
  text: [document.getElementById("sidebarStatusText"), document.getElementById("topbarStatusText")],
  dashboardApiStatus: document.getElementById("dashboardApiStatus"),
  statusOrb: document.getElementById("statusOrb"),
  statusHeadline: document.getElementById("statusHeadline"),
  statusSub: document.getElementById("statusSub"),
  statusEndpoint: document.getElementById("statusEndpoint"),
  statusLastChecked: document.getElementById("statusLastChecked")
};

function setStatusState(state) {
  // state: "checking" | "online" | "offline"
  statusTargets.dot.forEach((el) => {
    if (!el) return;
    el.classList.remove("is-online", "is-offline", "is-checking");
    el.classList.add(`is-${state}`);
  });

  const labels = {
    checking: "Checking API…",
    online: "API Connected",
    offline: "API Offline"
  };
  statusTargets.text.forEach((el) => { if (el) el.textContent = labels[state]; });
  if (statusTargets.dashboardApiStatus) statusTargets.dashboardApiStatus.textContent = labels[state].replace("API ", "");

  if (statusTargets.statusOrb) {
    statusTargets.statusOrb.classList.remove("is-online", "is-offline", "is-checking");
    statusTargets.statusOrb.classList.add(`is-${state}`);
  }
  if (statusTargets.statusHeadline) statusTargets.statusHeadline.textContent = labels[state];
  if (statusTargets.statusSub) {
    statusTargets.statusSub.textContent =
      state === "online"
        ? "The fraud detection service is reachable and responding."
        : state === "offline"
        ? "The fraud detection service could not be reached."
        : "Contacting the fraud detection service…";
  }
  if (statusTargets.statusEndpoint) statusTargets.statusEndpoint.textContent = API_URL;
  if (statusTargets.statusLastChecked) {
    statusTargets.statusLastChecked.textContent = new Date().toLocaleTimeString();
  }
}

async function checkAPIStatus() {
  setStatusState("checking");
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    // mode: "no-cors" lets us confirm the server is reachable at the
    // network level even if it hasn't been configured with CORS headers
    // for a plain GET. We can't read the response body in this mode,
    // but a resolved promise is enough to know the host is up.
    // NOTE: the actual /predict POST request below still requires the
    // backend to send proper CORS headers, since we need to read that
    // response's JSON body.
    await fetch(API_HEALTH_URL, {
      method: "GET",
      mode: "no-cors",
      signal: controller.signal
    });
    clearTimeout(timeout);

    setStatusState("online");
  } catch (err) {
    console.error("API status check failed:", err);
    setStatusState("offline");
  }
}

document.getElementById("recheckBtn").addEventListener("click", checkAPIStatus);

/* =========================================================================
   4. RISK SCORE SLIDER
   ========================================================================= */
const riskSlider = document.getElementById("f-risk");
const riskScoreOut = document.getElementById("riskScoreOut");
const riskBarFill = document.getElementById("riskBarFill");

function updateRiskVisual() {
  const value = Number(riskSlider.value); // 0–1 scale, e.g. 0.3
  riskScoreOut.textContent = value.toFixed(2);
  riskBarFill.style.width = `${value * 100}%`;

  // Colour transitions to signal magnitude — this is only visual feedback
  // on the raw input value, not a fraud verdict.
  let color;
  if (value < 0.34) color = "var(--success)";
  else if (value < 0.67) color = "var(--warning)";
  else color = "var(--danger)";
  riskBarFill.style.background = color;
}
riskSlider.addEventListener("input", updateRiskVisual);
updateRiskVisual();

/* =========================================================================
   5. FORM VALIDATION
   ========================================================================= */
const form = document.getElementById("transactionForm");
const formError = document.getElementById("formError");
const analyzeBtn = document.getElementById("analyzeBtn");

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}
function clearFormError() {
  formError.hidden = true;
  formError.textContent = "";
}

// Human-readable labels for error messaging, keyed by field id
const FIELD_LABELS = {
  "f-amount": "Transaction Amount",
  "f-type": "Transaction Type",
  "f-timestamp": "Timestamp",
  "f-balance": "Account Balance",
  "f-device": "Device Type",
  "f-location": "Location",
  "f-merchant": "Merchant Category",
  "f-ipflag": "IP Address Flag",
  "f-prevfraud": "Previous Fraudulent Activity",
  "f-dailycount": "Daily Transaction Count",
  "f-avgamount": "Average Transaction Amount (7d)",
  "f-failedcount": "Failed Transaction Count (7d)",
  "f-cardtype": "Card Type",
  "f-cardage": "Card Age",
  "f-distance": "Transaction Distance",
  "f-auth": "Authentication Method"
};

function validateForm() {
  let isValid = true;
  let firstInvalidEl = null;
  const missingLabels = [];
  clearFormError();

  form.querySelectorAll("input[required], select[required]").forEach((el) => {
    el.classList.remove("is-invalid");
    const value = el.type === "checkbox" ? true : el.value;
    if (value === "" || value === null || value === undefined) {
      el.classList.add("is-invalid");
      isValid = false;
      if (!firstInvalidEl) firstInvalidEl = el;
      missingLabels.push(FIELD_LABELS[el.id] || el.name || el.id);
    }
  });

  if (!isValid) {
    const preview = missingLabels.slice(0, 3).join(", ") + (missingLabels.length > 3 ? `, +${missingLabels.length - 3} more` : "");
    showFormError(`Please fill in all required fields — missing: ${preview}.`);
    if (firstInvalidEl) {
      firstInvalidEl.scrollIntoView({ behavior: "smooth", block: "center" });
      firstInvalidEl.focus({ preventScroll: true });
    }
  }
  return isValid;
}

// Clear invalid state as the person fixes a field
form.querySelectorAll("input, select").forEach((el) => {
  el.addEventListener("input", () => el.classList.remove("is-invalid"));
  el.addEventListener("change", () => el.classList.remove("is-invalid"));
});

/* =========================================================================
   6. BUILD REQUEST PAYLOAD
   ⚠️ API MAPPING — ADJUST HERE ⚠️
   The keys below are placeholders that mirror common fraud-detection
   feature names. Replace the object keys (left side, in quotes) with the
   exact field names expected by your FastAPI Pydantic request model.
   Do not guess in production — copy the names directly from your backend.
   ========================================================================= */
function buildTransactionPayload() {
  const formData = new FormData(form);

  return {
    Transaction_Amount: Number(formData.get("Transaction_Amount")),
    Transaction_Type: formData.get("Transaction_Type"),
    Timestamp: formData.get("Timestamp"),
    Account_Balance: Number(formData.get("Account_Balance")),
    Device_Type: formData.get("Device_Type"),
    Location: formData.get("Location"),
    Merchant_Category: formData.get("Merchant_Category"),
    IP_Address_Flag: Number(formData.get("IP_Address_Flag")),
    Previous_Fraudulent_Activity: Number(formData.get("Previous_Fraudulent_Activity")),
    Daily_Transaction_Count: Number(formData.get("Daily_Transaction_Count")),
    Avg_Transaction_Amount_7d: Number(formData.get("Avg_Transaction_Amount_7d")),
    Failed_Transaction_Count_7d: Number(formData.get("Failed_Transaction_Count_7d")),
    Card_Type: formData.get("Card_Type"),
    Card_Age: Number(formData.get("Card_Age")),
    Transaction_Distance: Number(formData.get("Transaction_Distance")),
    Authentication_Method: formData.get("Authentication_Method"),
    Risk_Score: Number(formData.get("Risk_Score")),
    Is_Weekend: document.getElementById("f-weekend").checked ? 1 : 0
  };
}

/* =========================================================================
   7. READ RESPONSE
   ⚠️ API MAPPING — ADJUST HERE ⚠️
   Update the property names on `data` below to match whatever your
   /predict endpoint actually returns (e.g. data.fraud_probability,
   data.is_fraud, data.prediction, etc).
   ========================================================================= */
function parsePredictionResponse(data) {
  // Log the raw response so it's easy to inspect the real shape in
  // DevTools → Console and adjust the mapping below if needed.
  console.log("Raw /predict response:", JSON.stringify(data, null, 2));

  // --- Probability -----------------------------------------------------
  let probability =
    typeof data.fraud_probability === "number"
      ? data.fraud_probability
      : typeof data.probability === "number"
      ? data.probability
      : typeof data.fraud_score === "number"
      ? data.fraud_score
      : null;

  // Normalize a 0–100 scale down to 0–1 if the backend sends a percentage.
  if (probability !== null && probability > 1) {
    probability = probability / 100;
  }

  // --- Decision ----------------------------------------------------------
  // Backends commonly return this as a boolean, a 0/1 number, or a text
  // label ("Fraud" / "Legitimate", "fraud" / "legit", "Yes" / "No", etc).
  // Boolean(Number("Legitimate")) silently evaluates to false for ANY
  // string, which is why a text-label response could previously read as
  // "legitimate" no matter what — this checks strings explicitly instead.
  const rawDecision = data.is_fraud ?? data.prediction ?? data.decision ?? data.result ?? data.label;

  let isFraud = null;
  if (typeof rawDecision === "boolean") {
    isFraud = rawDecision;
  } else if (typeof rawDecision === "number") {
    isFraud = rawDecision === 1;
  } else if (typeof rawDecision === "string") {
    const normalized = rawDecision.trim().toLowerCase();
    if (["fraud", "1", "true", "yes", "flagged"].includes(normalized)) {
      isFraud = true;
    } else if (["legitimate", "legit", "0", "false", "no", "not fraud", "cleared"].includes(normalized)) {
      isFraud = false;
    }
  }

  // Fall back to comparing probability against the local threshold only if
  // the backend didn't send a usable decision field at all.
  if (isFraud === null && probability !== null) {
    isFraud = probability >= DETECTION_THRESHOLD;
  }

  if (probability === null || isFraud === null) {
    throw new Error("Unexpected response shape from /predict.");
  }

  return { probability, isFraud };
}

/* =========================================================================
   8. RESULT RENDERING
   ========================================================================= */
const resultEmpty = document.getElementById("resultEmpty");
const resultContent = document.getElementById("resultContent");
const resultErrorBox = document.getElementById("resultErrorBox");
const resultErrorText = document.getElementById("resultErrorText");

const gaugeFill = document.getElementById("gaugeFill");
const gaugeValue = document.getElementById("gaugeValue");
const resultVerdict = document.getElementById("resultVerdict");
const verdictIcon = document.getElementById("verdictIcon");
const verdictText = document.getElementById("verdictText");
const metaProbability = document.getElementById("metaProbability");
const metaThreshold = document.getElementById("metaThreshold");
const metaDecision = document.getElementById("metaDecision");
const metaStatus = document.getElementById("metaStatus");

const GAUGE_CIRCUMFERENCE = 364.4; // 2 * PI * r(58)

const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 20 6.5v5C20 16.5 16.5 20 12 21c-4.5-1-8-4.5-8-9.5v-5Z"/><path d="m9 12 2 2 4-4"/></svg>`;
const ICON_WARN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 20 6.5v5C20 16.5 16.5 20 12 21c-4.5-1-8-4.5-8-9.5v-5Z"/><path d="M12 8v5"/><circle cx="12" cy="16.2" r="0.9" fill="currentColor" stroke="none"/></svg>`;

function showResultState(state) {
  // state: "empty" | "content" | "error"
  resultEmpty.hidden = state !== "empty";
  resultContent.hidden = state !== "content";
  resultErrorBox.hidden = state !== "error";
}

function renderPrediction({ probability, isFraud }) {
  const pct = Math.round(probability * 1000) / 10; // one decimal place

  metaThreshold.textContent = `${Math.round(DETECTION_THRESHOLD * 100)}%`;
  metaProbability.textContent = `${pct}%`;
  metaDecision.textContent = isFraud ? "FRAUD" : "LEGITIMATE";
  metaStatus.textContent = isFraud ? "Flagged for review" : "Cleared";

  gaugeValue.textContent = `${pct}%`;
  const offset = GAUGE_CIRCUMFERENCE - (Math.min(Math.max(probability, 0), 1) * GAUGE_CIRCUMFERENCE);
  // Force reflow so the transition always animates from the previous state
  gaugeFill.style.transition = "none";
  gaugeFill.style.strokeDashoffset = GAUGE_CIRCUMFERENCE;
  void gaugeFill.offsetWidth;
  gaugeFill.style.transition = "";
  gaugeFill.style.strokeDashoffset = offset;
  gaugeFill.style.stroke = isFraud ? "var(--danger)" : "var(--primary)";

  resultVerdict.classList.remove("is-legit", "is-fraud");
  resultVerdict.classList.add(isFraud ? "is-fraud" : "is-legit");
  verdictIcon.innerHTML = isFraud ? ICON_WARN : ICON_CHECK;
  verdictText.textContent = isFraud ? "Potential Fraud Detected" : "Transaction Appears Legitimate";

  showResultState("content");
}

/* =========================================================================
   9. SUBMIT HANDLER
   ========================================================================= */
function setLoading(isLoading) {
  analyzeBtn.disabled = isLoading;
  analyzeBtn.querySelector(".btn-label").hidden = isLoading;
  analyzeBtn.querySelector(".btn-spinner").hidden = !isLoading;
}

async function analyzeTransaction() {
  if (!validateForm()) return;

  setLoading(true);
  showResultState("empty"); // keep panel calm while the request is in flight

  try {
    const payload = buildTransactionPayload();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Server responded with status ${response.status}`);
    }

    const data = await response.json();
    const parsed = parsePredictionResponse(data);
    renderPrediction(parsed);
  } catch (err) {
    console.error("Prediction request failed:", err);

    let message = "Unable to connect to the fraud detection API. Please try again.";
    if (err.name === "AbortError") {
      message = "The request timed out. Please check your connection and try again.";
    } else if (err.message && err.message.startsWith("Server responded")) {
      message = "The fraud detection service returned an error. Please try again shortly.";
    }
    resultErrorText.textContent = message;
    showResultState("error");
  } finally {
    setLoading(false);
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  analyzeTransaction();
});

document.getElementById("retryBtn").addEventListener("click", analyzeTransaction);
document.getElementById("analyzeAnotherBtn").addEventListener("click", () => {
  showResultState("empty");
  form.reset();
  updateRiskVisual();

  // form.reset() clears Timestamp back to blank — restore "now" so it
  // doesn't immediately fail validation again.
  const timestampInput = document.getElementById("f-timestamp");
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  timestampInput.value = now.toISOString().slice(0, 16);

  window.scrollTo({ top: form.offsetTop - 100, behavior: "smooth" });
});

/* =========================================================================
   9b. AMOUNT SENSITIVITY TEST
   Reruns the current transaction through /predict at several amounts,
   holding every other field fixed, to isolate the effect of amount alone.
   ========================================================================= */
const sensAmountsInput = document.getElementById("sensAmounts");
const runSensitivityBtn = document.getElementById("runSensitivityBtn");
const sensitivityError = document.getElementById("sensitivityError");
const sensitivityResults = document.getElementById("sensitivityResults");
const sensitivityTbody = document.getElementById("sensitivityTbody");

const MAX_SENSITIVITY_AMOUNTS = 10;

function parseSensitivityAmounts(raw) {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "")
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0)
    .slice(0, MAX_SENSITIVITY_AMOUNTS);
}

function setSensitivityLoading(isLoading) {
  runSensitivityBtn.disabled = isLoading;
  runSensitivityBtn.querySelector(".btn-label").hidden = isLoading;
  runSensitivityBtn.querySelector(".btn-spinner").hidden = !isLoading;
}

async function runOneSensitivityRequest(payload) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok) throw new Error(`Status ${response.status}`);

    const data = await response.json();
    return parsePredictionResponse(data);
  } catch (err) {
    console.error("Sensitivity request failed for amount", payload.Transaction_Amount, err);
    return null; // signals an error row
  }
}

function renderSensitivityRow(amount, result) {
  const tr = document.createElement("tr");

  const amountTd = document.createElement("td");
  amountTd.className = "sens-amount";
  amountTd.textContent = `$${amount.toLocaleString()}`;
  tr.appendChild(amountTd);

  const probTd = document.createElement("td");
  if (result) {
    const pct = Math.round(result.probability * 1000) / 10;
    probTd.innerHTML = `
      <div class="sens-prob-cell">
        <div class="sens-prob-track"><div class="sens-prob-fill ${result.isFraud ? "is-fraud" : "is-legit"}" style="width:${Math.min(Math.max(result.probability, 0), 1) * 100}%"></div></div>
        <span class="sens-prob-text">${pct}%</span>
      </div>`;
  } else {
    probTd.innerHTML = `<span class="sens-prob-text">—</span>`;
  }
  tr.appendChild(probTd);

  const decisionTd = document.createElement("td");
  if (result) {
    decisionTd.innerHTML = `<span class="sens-badge ${result.isFraud ? "is-fraud" : "is-legit"}">${result.isFraud ? "FRAUD" : "LEGITIMATE"}</span>`;
  } else {
    decisionTd.innerHTML = `<span class="sens-badge is-error">Request failed</span>`;
  }
  tr.appendChild(decisionTd);

  return tr;
}

async function runSensitivityTest() {
  sensitivityError.hidden = true;

  // Reuse the existing form validation so every non-amount field is present.
  if (!validateForm()) return;

  const amounts = parseSensitivityAmounts(sensAmountsInput.value);
  if (amounts.length === 0) {
    sensitivityError.textContent = "Enter at least one valid, non-negative amount (comma-separated).";
    sensitivityError.hidden = false;
    return;
  }

  setSensitivityLoading(true);
  sensitivityResults.hidden = true;
  sensitivityTbody.innerHTML = "";

  const basePayload = buildTransactionPayload();

  // Run sequentially so the backend isn't hit with a burst of parallel requests.
  for (const amount of amounts) {
    const payload = { ...basePayload, Transaction_Amount: amount };
    const result = await runOneSensitivityRequest(payload);
    sensitivityTbody.appendChild(renderSensitivityRow(amount, result));
    sensitivityResults.hidden = false;
  }

  setSensitivityLoading(false);
}

runSensitivityBtn.addEventListener("click", runSensitivityTest);

/* =========================================================================
   10. INIT
   ========================================================================= */
document.addEventListener("DOMContentLoaded", () => {
  checkAPIStatus();

  // Pre-fill Timestamp with "now" so the datetime-local field is never left
  // in a half-picked state (a common cause of it silently reading as empty).
  const timestampInput = document.getElementById("f-timestamp");
  if (timestampInput && !timestampInput.value) {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    timestampInput.value = now.toISOString().slice(0, 16);
  }
});
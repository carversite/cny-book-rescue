(function (root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }

  root.CNYFormUtils = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const ithacaZipCodes = new Set(["14850", "14851", "14852", "14853"]);
  const ithacaBoxMinimum = 5;

  function isPracticalEmail(value) {
    const email = String(value || "").trim();

    if (!email || email.length > 254 || /\s/.test(email)) {
      return false;
    }

    const parts = email.split("@");

    if (parts.length !== 2) {
      return false;
    }

    const [local, domain] = parts;

    if (!local || local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
      return false;
    }

    if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || !domain || domain.length > 253 || domain.includes("..")) {
      return false;
    }

    const labels = domain.split(".");

    if (labels.length < 2 || labels.some((label) => !label || label.length > 63 || !/^[A-Za-z0-9-]+$/.test(label) || label.startsWith("-") || label.endsWith("-"))) {
      return false;
    }

    const suffix = labels[labels.length - 1];
    return /^[A-Za-z]{2,63}$/.test(suffix) || /^xn--[A-Za-z0-9-]{2,59}$/i.test(suffix);
  }

  function normalizeFiveDigitZip(value) {
    return String(value || "").replace(/\D/g, "").slice(0, 5);
  }

  function buildZipIndex(data) {
    const index = {};
    const minimums = data.countyMinimums || {};

    Object.entries(data.countyZipCodes || {}).forEach(([county, zipCodes]) => {
      zipCodes.forEach((zipCode) => {
        index[zipCode] ||= {
          serviceCounties: [],
          allCounties: [],
          requiresCountyConfirmation: false
        };

        index[zipCode].serviceCounties.push(county);
      });
    });

    Object.entries(index).forEach(([zipCode, entry]) => {
      entry.serviceCounties = [...new Set(entry.serviceCounties)].sort();
      const crossCounty = data.crossCountyAssociations?.[zipCode];
      entry.allCounties = crossCounty ? [...crossCounty].sort() : [...entry.serviceCounties];
      entry.requiresCountyConfirmation = entry.allCounties.length > 1;
      entry.minimums = Object.fromEntries(entry.serviceCounties.map((county) => [county, minimums[county]]));
    });

    return index;
  }

  function isIthacaPickup(zipCode, city) {
    return ithacaZipCodes.has(String(zipCode || "")) || String(city || "").trim().toLowerCase() === "ithaca";
  }

  function getLocationStatus(zipCode, selectedCounty, zipIndex, city) {
    if (!/^\d{5}$/.test(String(zipCode || ""))) {
      return { status: "invalid_format" };
    }

    if (isIthacaPickup(zipCode, city)) {
      return { status: "valid", minimum: ithacaBoxMinimum, unit: "boxes" };
    }

    const entry = zipIndex[String(zipCode)];

    if (!entry) {
      return { status: "outside_service_area" };
    }

    if (entry.requiresCountyConfirmation) {
      if (!selectedCounty || !entry.serviceCounties.includes(selectedCounty)) {
        return {
          status: "county_unresolved",
          serviceCounties: entry.serviceCounties,
          allCounties: entry.allCounties
        };
      }

      return {
        status: "valid",
        county: selectedCounty,
        minimum: entry.minimums[selectedCounty],
        serviceCounties: entry.serviceCounties,
        allCounties: entry.allCounties
      };
    }

    const county = entry.serviceCounties[0];
    return {
      status: "valid",
      county,
      minimum: entry.minimums[county],
      serviceCounties: entry.serviceCounties,
      allCounties: entry.allCounties
    };
  }

  function quantityMeetsMinimum(value, minimum) {
    const lowerBounds = {
      "25-49": 25,
      "50-100": 50,
      "101-500": 101,
      "501-1000": 501,
      "1001-plus": 1001
    };

    return Boolean(lowerBounds[value] && lowerBounds[value] >= Number(minimum));
  }

  function boxCountMeetsMinimum(value, minimum) {
    return /^\d+$/.test(String(value || "")) && Number.isSafeInteger(Number(value)) && Number(value) >= minimum;
  }

  async function submitToWeb3Forms(endpoint, payload, timeoutMs = 10000) {
    if (!endpoint || !payload.access_key) throw new Error("The form submission service is not configured.");
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error("Your request is most likely in. If you don't hear back soon, give us a call or text.");
        error.name = "Web3FormsTimeoutError";
        reject(error);
        controller.abort();
      }, timeoutMs);
    });
    async function send() {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      let data;
      try { data = await response.json(); } catch { data = null; }
      if (!response.ok || data?.success !== true) {
        throw new Error(data?.message || data?.body?.message || "Something went wrong while sending your request. Please try again in a moment.");
      }
    }
    try {
      await Promise.race([send(), deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    boxCountMeetsMinimum,
    buildZipIndex,
    getLocationStatus,
    isIthacaPickup,
    isPracticalEmail,
    normalizeFiveDigitZip,
    quantityMeetsMinimum,
    submitToWeb3Forms
  };
});

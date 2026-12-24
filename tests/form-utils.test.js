const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const utils = require("../js/form-utils.js");

const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "service-area-zips.json"), "utf8"));
const zipIndex = utils.buildZipIndex(data);
const formEndpoint = "https://example.invalid/ajax/recipient";

test("service-area data contains 257 unique ZIP codes", () => {
  assert.equal(Object.keys(zipIndex).length, 257);
});

test("representative core and surrounding ZIPs use the correct minimum", () => {
  assert.deepEqual(utils.getLocationStatus("13210", "", zipIndex), {
    status: "valid",
    county: "Onondaga",
    minimum: 25,
    serviceCounties: ["Onondaga"],
    allCounties: ["Onondaga"]
  });
  assert.equal(utils.getLocationStatus("13021", "", zipIndex).minimum, 50);
  assert.equal(utils.getLocationStatus("13326", "", zipIndex).minimum, 50);
});

test("cross-county ZIPs require an explicit supported county", () => {
  assert.equal(utils.getLocationStatus("13502", "", zipIndex).status, "county_unresolved");
  assert.equal(utils.getLocationStatus("13502", "Oneida", zipIndex).minimum, 25);
  assert.equal(utils.getLocationStatus("13502", "Herkimer", zipIndex).minimum, 50);
  assert.equal(utils.getLocationStatus("14882", "", zipIndex).status, "county_unresolved");
  assert.equal(utils.getLocationStatus("14882", "Cayuga", zipIndex).minimum, 50);
});

test("ZIP formatting and out-of-area checks are distinct", () => {
  assert.equal(utils.getLocationStatus("1321", "", zipIndex).status, "invalid_format");
  assert.equal(utils.getLocationStatus("99999", "", zipIndex).status, "outside_service_area");
  assert.equal(utils.normalizeFiveDigitZip("13a210-9999"), "13210");
});

test("Sherburne ZIP supports Chenango without extending countywide", () => {
  const unresolved = utils.getLocationStatus("13460", "", zipIndex);
  assert.equal(unresolved.status, "county_unresolved");
  assert.deepEqual(unresolved.serviceCounties, ["Chenango", "Madison"]);
  assert.equal(utils.getLocationStatus("13460", "Chenango", zipIndex).minimum, 50);
  assert.equal(utils.getLocationStatus("13460", "Madison", zipIndex).minimum, 25);
  assert.equal(utils.getLocationStatus("13461", "", zipIndex).county, "Oneida");
  assert.equal(utils.getLocationStatus("13461", "", zipIndex).minimum, 25);
  assert.equal(utils.getLocationStatus("13332", "Chenango", zipIndex).status, "county_unresolved");
  assert.deepEqual(data.countyZipCodes.Chenango, ["13460"]);
});

test("quantity minimum logic rejects the 25-49 band for a 50-item county", () => {
  assert.equal(utils.quantityMeetsMinimum("25-49", 25), true);
  assert.equal(utils.quantityMeetsMinimum("25-49", 50), false);
  assert.equal(utils.quantityMeetsMinimum("50-100", 50), true);
});

test("Ithaca ZIPs and the normalized pickup city use a five-box minimum", () => {
  const expected = { status: "valid", minimum: 5, unit: "boxes" };
  for (const zip of ["14850", "14851", "14852", "14853"]) {
    assert.deepEqual(utils.getLocationStatus(zip, "", null), expected);
  }
  assert.deepEqual(utils.getLocationStatus("99999", "", zipIndex, " iTHaCa "), expected);
  assert.equal(utils.getLocationStatus("99999", "", zipIndex, "Ithaca Falls").status, "outside_service_area");
  assert.equal(utils.getLocationStatus("1485", "", zipIndex, "Ithaca").status, "invalid_format");
  assert.equal(utils.getLocationStatus("14882", "Cayuga", zipIndex, "Lansing").minimum, 50);
  assert.equal(utils.getLocationStatus("13210", "", zipIndex, "Syracuse").minimum, 25);
});

test("Ithaca minimum accepts only whole box counts of five or more", () => {
  for (const count of ["", "0", "4", "4.5", "5.5", "5e1", "-5"]) {
    assert.equal(utils.boxCountMeetsMinimum(count, 5), false);
  }
  for (const count of ["5", "6", "50"]) assert.equal(utils.boxCountMeetsMinimum(count, 5), true);
});

test("practical email validation accepts normal addresses and rejects malformed ones", () => {
  assert.equal(utils.isPracticalEmail("reader@example.com"), true);
  assert.equal(utils.isPracticalEmail("first.last+pickup@sub.example.org"), true);
  assert.equal(utils.isPracticalEmail("reader@@example.com"), false);
  assert.equal(utils.isPracticalEmail("reader..name@example.com"), false);
  assert.equal(utils.isPracticalEmail("reader@example"), false);
  assert.equal(utils.isPracticalEmail("reader@-example.com"), false);
});

test("FormSubmit keeps the AJAX JSON request and accepts explicit success", async (t) => {
  const payload = { name: "Test Donor", "Estimated Number of Boxes": "5" };
  let success = true;
  const fetch = t.mock.method(globalThis, "fetch", async () => ({
    ok: true, json: async () => ({ success })
  }));
  await utils.submitToFormSubmit(formEndpoint, payload);
  success = "true";
  await utils.submitToFormSubmit(formEndpoint, payload);
  assert.equal(fetch.mock.calls.length, 2);
  for (const { arguments: [url, options] } of fetch.mock.calls) {
    assert.equal(url, formEndpoint);
    assert.equal(options.method, "POST");
    assert.deepEqual(options.headers, { "Content-Type": "application/json", Accept: "application/json" });
    assert.deepEqual(JSON.parse(options.body), payload);
    assert.equal(options.signal.aborted, false);
  }
});

test("FormSubmit rejects explicit refusal, HTTP errors and unreadable responses", async (t) => {
  let response;
  t.mock.method(globalThis, "fetch", async () => response);
  for (const success of [false, "false"]) {
    response = { ok: true, json: async () => ({ success, message: "Request refused." }) };
    await assert.rejects(utils.submitToFormSubmit(formEndpoint, {}), /Request refused/);
  }
  response = { ok: false, json: async () => ({ success: true }) };
  await assert.rejects(utils.submitToFormSubmit(formEndpoint, {}), /Something went wrong/);
  response = { ok: true, json: async () => { throw new SyntaxError("Not JSON"); } };
  await assert.rejects(utils.submitToFormSubmit(formEndpoint, {}), /Something went wrong/);
});

test("FormSubmit times out once whether the response or its body stalls", async (t) => {
  const stall = () => new Promise(() => {});
  let waitForHeaders = true;
  const fetch = t.mock.method(globalThis, "fetch", async () => waitForHeaders ? stall() : { ok: true, json: stall });
  const timeout = {
    name: "FormSubmitTimeoutError",
    message: "Your request is most likely in. If you don't hear back soon, give us a text."
  };
  await assert.rejects(utils.submitToFormSubmit(formEndpoint, {}, 15), timeout);
  waitForHeaders = false;
  await assert.rejects(utils.submitToFormSubmit(formEndpoint, {}, 15), timeout);
  assert.equal(fetch.mock.calls.length, 2);
  assert.ok(fetch.mock.calls.every(({ arguments: [, options] }) => options.signal.aborted));
});

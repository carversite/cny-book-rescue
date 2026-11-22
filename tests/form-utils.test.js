const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const utils = require("../js/form-utils.js");

const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "service-area-zips.json"), "utf8"));
const zipIndex = utils.buildZipIndex(data);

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

test("quantity minimum logic rejects the 25-49 band for a 50-item county", () => {
  assert.equal(utils.quantityMeetsMinimum("25-49", 25), true);
  assert.equal(utils.quantityMeetsMinimum("25-49", 50), false);
  assert.equal(utils.quantityMeetsMinimum("50-100", 50), true);
});

test("practical email validation accepts normal addresses and rejects malformed ones", () => {
  assert.equal(utils.isPracticalEmail("reader@example.com"), true);
  assert.equal(utils.isPracticalEmail("first.last+pickup@sub.example.org"), true);
  assert.equal(utils.isPracticalEmail("reader@@example.com"), false);
  assert.equal(utils.isPracticalEmail("reader..name@example.com"), false);
  assert.equal(utils.isPracticalEmail("reader@example"), false);
  assert.equal(utils.isPracticalEmail("reader@-example.com"), false);
});

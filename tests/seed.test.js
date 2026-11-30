const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isLedgerData } = require("../src/lib/backup.ts");
const { daysBetween, japanToday } = require("../src/lib/dates.ts");
const { expiryStatus } = require("../src/lib/expiry.ts");
const { createSeed, DEMO_SITE_NAME } = require("../src/lib/seed.ts");
const { summarizeCategories } = require("../src/lib/stats.ts");
const { summarizeProducts } = require("../src/lib/stock.ts");
const { TODAY } = require("./fixtures.js");

const sampleMoments = [
  ["通常日の0時台", "2026-11-28T15:37:00.000Z", "2026-11-29"],
  ["月初の0時ちょうど", "2026-11-30T15:00:00.000Z", "2026-12-01"],
  ["月末の23時台", "2026-11-30T14:42:00.000Z", "2026-11-30"],
  ["年初の0時台", "2026-12-31T15:08:00.000Z", "2027-01-01"],
  ["うるう月の最終日", "2028-02-28T15:08:00.000Z", "2028-02-29"],
];

for (const [description, iso, expectedDate] of sampleMoments) {
  const today = japanToday(new Date(iso));

  test(`シードの登録日と増減履歴が未来にならない: ${description}`, () => {
    assert.equal(today, expectedDate);
    const data = createSeed(today);
    assert.ok(data.lots.length > 0);
    assert.ok(data.history.some((entry) => entry.delta < 0));
    assert.ok(data.lots.every((lot) => lot.addedOn <= today));
    for (const entry of data.history) {
      const lot = data.lots.find((candidate) => candidate.id === entry.lotId);
      assert.ok(lot);
      assert.ok(lot.addedOn <= entry.date && entry.date <= today);
    }
  });

  test(`シードは読み込み時の検証を通過する: ${description}`, () => {
    assert.equal(isLedgerData(createSeed(today), today), true);
  });
}

test("デモの事業所は架空であることが名称から分かる", () => {
  assert.equal(DEMO_SITE_NAME, "（架空）南口ストア");
});

test("デモに4つの保管場所と15〜25ロットがある", () => {
  const data = createSeed(TODAY);
  assert.equal(data.locations.length, 4);
  assert.ok(data.lots.length >= 15 && data.lots.length <= 25);
  assert.equal(new Set(data.lots.map((lot) => lot.locationId)).size, 4);
});

test("デモに水・食料・ライトや電池・救急・衛生の品目がある", () => {
  const data = createSeed(TODAY);
  const names = new Set(
    data.products.map(
      (product) => data.categories.find((category) => category.id === product.categoryId).name,
    ),
  );
  for (const category of ["水", "食料", "救急", "衛生"]) {
    assert.ok(names.has(category));
  }
  assert.ok([...names].some((name) => /ライト.*電池/.test(name)));
});

test("デモの期限切れは2〜3ロットで30日以内も複数ある", () => {
  const statuses = createSeed(TODAY).lots.map((lot) => expiryStatus(lot.expiresOn, TODAY));
  const expired = statuses.filter((status) => status === "expired").length;
  const soon = statuses.filter((status) => status === "within30").length;
  assert.ok(expired >= 2 && expired <= 3);
  assert.ok(soon >= 3 && soon <= 7);
});

test("デモに90日以内、まだ先、期限なしのロットが混在する", () => {
  const statuses = new Set(createSeed(TODAY).lots.map((lot) => expiryStatus(lot.expiresOn, TODAY)));
  for (const status of ["within90", "later", "none"]) {
    assert.ok(statuses.has(status));
  }
});

test("デモの不足は1〜2分類に限られる", () => {
  const categories = summarizeCategories(createSeed(TODAY), TODAY);
  const shortages = categories.filter((group) =>
    group.products.some((product) => product.shortage > 0),
  );
  assert.ok(shortages.length >= 1 && shortages.length <= 2);
});

test("デモには複数の保管場所・期限に分かれる同じ品目がある", () => {
  const data = createSeed(TODAY);
  const multiLocation = summarizeProducts(data, TODAY).filter((entry) => {
    const lots = data.lots.filter((lot) => lot.productId === entry.product.id);
    return (
      new Set(lots.map((lot) => lot.locationId)).size >= 2 &&
      new Set(lots.map((lot) => lot.expiresOn)).size >= 2
    );
  });
  assert.ok(multiLocation.length >= 2);
});

test("別の日にシードを作ると期限・登録日・増減履歴が相対的にずれる", () => {
  const anotherDay = "2027-02-02";
  const earlier = createSeed(TODAY);
  const later = createSeed(anotherDay);
  const offset = daysBetween(TODAY, anotherDay);
  assert.notEqual(offset, 0);
  earlier.lots.forEach((lot, index) => {
    const shifted = later.lots[index];
    assert.equal(shifted.id, lot.id);
    assert.equal(daysBetween(lot.addedOn, shifted.addedOn), offset);
    if (lot.expiresOn) {
      assert.equal(daysBetween(lot.expiresOn, shifted.expiresOn), offset);
    } else {
      assert.equal(shifted.expiresOn, null);
    }
  });
  earlier.history.forEach((entry, index) => {
    assert.equal(daysBetween(entry.date, later.history[index].date), offset);
  });
});

test("デモの場所・ロット・履歴のメモに同じ文面を使い回さない", () => {
  const data = createSeed(TODAY);
  const notes = [...data.locations, ...data.lots, ...data.history]
    .map((entry) => entry.note.trim())
    .filter(Boolean);
  assert.ok(notes.length >= data.lots.length);
  assert.equal(new Set(notes).size, notes.length);
});

function hasRepeatedCycle(values) {
  for (let period = 1; period <= values.length / 2; period += 1) {
    if (values.every((value, index) => value === values[index % period])) {
      return true;
    }
  }
  return false;
}

test("デモのロット数量に等差の順送りや短い繰り返しがない", () => {
  const quantities = createSeed(TODAY).lots.map((lot) => lot.quantity);
  const changes = quantities.slice(1).map((quantity, index) => quantity - quantities[index]);
  assert.ok(new Set(quantities).size >= 7);
  assert.ok(new Set(changes).size >= 7);
  assert.equal(hasRepeatedCycle(quantities), false);
});

test("デモの期限の間隔は等差で並ばず、期限区分も短い周期で繰り返さない", () => {
  const { lots } = createSeed(TODAY);
  const offsets = lots
    .filter((lot) => lot.expiresOn)
    .map((lot) => daysBetween(TODAY, lot.expiresOn));
  const changes = offsets.slice(1).map((days, index) => days - offsets[index]);
  const statuses = lots.map((lot) => expiryStatus(lot.expiresOn, TODAY));
  assert.ok(new Set(offsets).size >= 8);
  assert.ok(changes.some((delta) => delta > 0) && changes.some((delta) => delta < 0));
  assert.equal(hasRepeatedCycle(statuses), false);
});

test("デモの場所と品目を短い周期で振り分けた並びにしない", () => {
  const { lots } = createSeed(TODAY);
  assert.equal(hasRepeatedCycle(lots.map((lot) => lot.locationId)), false);
  assert.equal(hasRepeatedCycle(lots.map((lot) => lot.productId)), false);
});

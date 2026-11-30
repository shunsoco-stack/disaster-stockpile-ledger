const assert = require("node:assert/strict");
const { test } = require("node:test");
const { addDays, daysBetween, isCalendarDate, japanToday } = require("../src/lib/dates.ts");
const { expiryStatus, sortByExpiry } = require("../src/lib/expiry.ts");
const { TODAY, ledgerFixture } = require("./fixtures.js");

const japanDateCases = [
  ["日本時間の23時59分", "2026-11-30T14:59:59.999Z", "2026-11-30"],
  ["日本時間の日付が変わる瞬間", "2026-11-30T15:00:00.000Z", "2026-12-01"],
  ["日本時間の0時台", "2026-11-30T15:31:00.000Z", "2026-12-01"],
  ["日本時間の年始", "2026-12-31T15:00:00.000Z", "2027-01-01"],
  ["日本時間のうるう日", "2028-02-28T15:00:00.000Z", "2028-02-29"],
];

for (const [description, iso, expected] of japanDateCases) {
  test(description, () => {
    assert.equal(japanToday(new Date(iso)), expected);
  });
}

const calendarCases = [
  ["通常の日付", "2026-11-30", true],
  ["うるう年の2月29日", "2028-02-29", true],
  ["平年の2月29日", "2026-02-29", false],
  ["11月31日", "2026-11-31", false],
  ["月が13", "2026-13-01", false],
  ["月が0", "2026-00-01", false],
  ["日が0", "2026-01-00", false],
  ["月日が1桁", "2026-1-1", false],
  ["スラッシュ区切り", "2026/01/01", false],
  ["日時付き", "2026-01-01T00:00:00+09:00", false],
  ["余白付き", " 2026-01-01", false],
  ["期限なしの値", null, false],
  ["数字型", 20260101, false],
];

for (const [description, input, expected] of calendarCases) {
  test(`日付の検証: ${description}`, () => {
    assert.equal(isCalendarDate(input), expected);
  });
}

const dateArithmeticCases = [
  ["月末から月初", "2026-11-30", 1, "2026-12-01"],
  ["月初から前月末", "2026-11-01", -1, "2026-10-31"],
  ["年をまたぐ", "2026-12-31", 1, "2027-01-01"],
  ["うるう日をまたぐ", "2028-02-28", 2, "2028-03-01"],
  ["平年の2月末", "2026-02-28", 1, "2026-03-01"],
  ["当日", TODAY, 0, TODAY],
];

for (const [description, date, offset, expected] of dateArithmeticCases) {
  test(`日付の加減算: ${description}`, () => {
    assert.equal(addDays(date, offset), expected);
    assert.equal(daysBetween(date, expected), offset);
  });
}

test("異なる月の負の日数", () => {
  assert.equal(daysBetween("2026-12-10", "2026-11-10"), -30);
});

const expiryCases = [
  ["前日で期限切れ", -1, "expired"],
  ["期限当日は有効", 0, "within30"],
  ["翌日が期限", 1, "within30"],
  ["30日ちょうど", 30, "within30"],
  ["31日目", 31, "within90"],
  ["90日ちょうど", 90, "within90"],
  ["91日目", 91, "later"],
  ["1年以上先", 400, "later"],
];

for (const [description, offset, expected] of expiryCases) {
  test(`期限区分: ${description}`, () => {
    assert.equal(expiryStatus(addDays(TODAY, offset), TODAY), expected);
  });
}

test("期限なしのロットは期限なし区分に入る", () => {
  assert.equal(expiryStatus(null, TODAY), "none");
});

test("期限順では古い期限から並べて期限なしを最後に置く", () => {
  const { lots } = ledgerFixture();
  assert.deepEqual(
    sortByExpiry(lots).map((lot) => lot.id),
    ["water-expired", "water-soon", "rice-soon", "water-later", "lantern-no-expiry"],
  );
});

test("期限順のソートは入力を変更しない", () => {
  const { lots } = ledgerFixture();
  const before = structuredClone(lots);
  assert.notEqual(sortByExpiry(lots), lots);
  assert.deepEqual(lots, before);
});

test("同じ期限のロットは入力順を保つ", () => {
  const first = ledgerFixture().lots[0];
  const lots = [first, { ...first, id: "second" }];
  assert.deepEqual(
    sortByExpiry(lots).map((lot) => lot.id),
    [first.id, "second"],
  );
});

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  defaultInventoryFilters,
  filterInventoryLots,
  readInventoryFilters,
} = require("../src/lib/inventory-filters.ts");
const { TODAY, ledgerFixture } = require("./fixtures.js");

const allLots = ["water-expired", "water-soon", "rice-soon", "water-later", "lantern-no-expiry"];

function matchingIds(data, filters = {}) {
  return filterInventoryLots(data, TODAY, { ...defaultInventoryFilters, ...filters }).map(
    ({ id }) => id,
  );
}

for (const [description, filters, expected] of [
  ["条件指定なしは期限順", {}, allLots],
  ["分類を指定", { category: "food" }, ["rice-soon"]],
  ["保管場所を指定", { location: "warehouse" }, ["water-expired", "water-later"]],
  ["期限切れのみ", { expiry: "expired" }, ["water-expired"]],
  ["期限まで30日以内のみ", { expiry: "within30" }, ["water-soon"]],
  ["期限まで31〜90日の範囲のみ", { expiry: "within90" }, ["rice-soon"]],
  ["期限が91日以上先のみ", { expiry: "later" }, ["water-later"]],
  ["期限の設定がないもののみ", { expiry: "none" }, ["lantern-no-expiry"]],
  ["品名の一部で検索", { search: "ランタン" }, ["lantern-no-expiry"]],
  ["前後の空白を除いて検索", { search: "  アルファ化米　" }, ["rice-soon"]],
  [
    "全角英数と大文字を正規化して検索",
    { search: "２ｌ" },
    allLots.filter((id) => id.startsWith("water-")),
  ],
  ["半角カナを正規化して検索", { search: "ｱﾙﾌｧ" }, ["rice-soon"]],
  ["空白だけの検索は条件なし", { search: " 　 " }, allLots],
  [
    "すべての条件に一致するロットだけを残す",
    { category: "water", location: "office", expiry: "within30", search: "保存" },
    ["water-soon"],
  ],
  ["個別に一致する条件でも組み合わせて0件となる", { category: "food", location: "vehicle" }, []],
  ["メモ内の文字列は品名検索に含めない", { search: "未開封" }, []],
]) {
  test("一覧の絞り込み: " + description, () => {
    assert.deepEqual(matchingIds(ledgerFixture(), filters), expected);
  });
}

test("残数がゼロのロットは指定時だけ一覧に含める", () => {
  const data = ledgerFixture();
  data.lots[0].quantity = 0;
  assert.deepEqual(matchingIds(data, { expiry: "expired" }), []);
  assert.deepEqual(matchingIds(data, { expiry: "expired", includeEmpty: true }), ["water-expired"]);
});

test("絞り込みと期限順の並び替えで元データは変わらない", () => {
  const data = ledgerFixture();
  const before = structuredClone(data);
  assert.deepEqual(matchingIds(data), allLots);
  assert.deepEqual(data, before);
});

test("一覧URLで指定した既知の分類・保管場所・期限区分をすべて適用する", () => {
  const data = ledgerFixture();
  const url = new URLSearchParams("category=water&location=office&expiry=within30");
  assert.deepEqual(matchingIds(data, readInventoryFilters(url, data)), ["water-soon"]);
});

test("未登録の分類IDと保管場所IDを一覧URLに指定しても既知の期限区分は使う", () => {
  const data = ledgerFixture();
  const url = new URLSearchParams("category=missing&location=removed&expiry=within30");
  const filters = readInventoryFilters(url, data);
  assert.deepEqual(filters, { ...defaultInventoryFilters, expiry: "within30" });
  assert.deepEqual(matchingIds(data, filters), ["water-soon"]);
});

for (const expiry of ["unknown", "toString", "__proto__"]) {
  test("一覧URLの未知の期限区分 " + expiry + " は条件に加えない", () => {
    const data = ledgerFixture();
    const url = new URLSearchParams({ category: "lighting", expiry });
    assert.deepEqual(matchingIds(data, readInventoryFilters(url, data)), ["lantern-no-expiry"]);
  });
}

test("シードに存在しない登録済み保管場所も一覧URLから絞り込める", () => {
  const data = ledgerFixture();
  data.locations.push({ id: "custom-room", name: "新設倉庫", note: "" });
  data.lots[1].locationId = "custom-room";
  const url = new URLSearchParams("location=custom-room");
  assert.deepEqual(matchingIds(data, readInventoryFilters(url, data)), ["water-soon"]);
});

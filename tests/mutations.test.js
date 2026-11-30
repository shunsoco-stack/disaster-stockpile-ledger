const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  adjustQuantity,
  getLotDetails,
  removeCategory,
  saveCategory,
  saveLot,
  saveProduct,
} = require("../src/lib/items.ts");
const { removeLocation, saveLocation } = require("../src/lib/locations.ts");
const { TODAY, historyChange, ledgerFixture } = require("./fixtures.js");

test("ロット詳細に品目・分類・場所がそろう", () => {
  const data = ledgerFixture();
  const details = getLotDetails(data, "water-expired");
  assert.equal(details.lot.id, "water-expired");
  assert.equal(details.product.name, "保存水 2L");
  assert.equal(details.category.name, "水");
  assert.equal(details.location.name, "備蓄倉庫");
});

test("存在しないロットの詳細を開く", () => {
  assert.equal(getLotDetails(ledgerFixture(), "missing"), undefined);
});

test("ロット詳細の履歴は対象ロットのみを新しい順に表示する", () => {
  const data = adjustQuantity(ledgerFixture(), "water-soon", 2, historyChange());
  assert.deepEqual(
    getLotDetails(data, "water-expired").history.map((entry) => entry.delta),
    [-2, 7],
  );
});

test("同日の履歴は後から追加した項目が先に並ぶ", () => {
  const first = adjustQuantity(ledgerFixture(), "water-expired", 1, historyChange());
  const second = adjustQuantity(
    first,
    "water-expired",
    -1,
    historyChange({ historyId: "history-newest" }),
  );
  assert.deepEqual(
    getLotDetails(second, "water-expired")
      .history.slice(0, 2)
      .map((entry) => entry.id),
    ["history-newest", "history-new"],
  );
});

test("補充は数量を増やして履歴に日付・増減・メモを残す", () => {
  const data = ledgerFixture();
  const next = adjustQuantity(data, "water-soon", 4, historyChange({ note: "期限切れの補充分" }));
  assert.equal(getLotDetails(next, "water-soon").lot.quantity, 7);
  assert.deepEqual(next.history.at(-1), {
    id: "history-new",
    lotId: "water-soon",
    date: TODAY,
    delta: 4,
    note: "期限切れの補充分",
  });
});

test("期限切れロットの全量を減らして数量ゼロにできる", () => {
  const next = adjustQuantity(ledgerFixture(), "water-expired", -5, historyChange());
  assert.equal(getLotDetails(next, "water-expired").lot.quantity, 0);
  assert.equal(next.history.at(-1).delta, -5);
});

test("数量変更で元の台帳と配列を書き換えない", () => {
  const data = ledgerFixture();
  const before = structuredClone(data);
  const updated = adjustQuantity(data, "water-soon", 1, historyChange());
  assert.notEqual(updated, data);
  assert.notEqual(updated.lots, data.lots);
  assert.notEqual(updated.history, data.history);
  assert.deepEqual(data, before);
});

for (const [description, delta] of [
  ["在庫を超える減算", -4],
  ["小数の増減", 1.5],
  ["無限大", Number.POSITIVE_INFINITY],
  ["安全な整数範囲を超える加算", Number.MAX_SAFE_INTEGER],
]) {
  test(`数量変更を拒否: ${description}`, () => {
    assert.throws(() => adjustQuantity(ledgerFixture(), "water-soon", delta, historyChange()));
  });
}

test("存在しないロットの数量変更を拒否する", () => {
  assert.throws(() => adjustQuantity(ledgerFixture(), "missing", 1, historyChange()));
});

test("既存の品目を異なる期限の新規ロットとして追加できる", () => {
  const data = ledgerFixture();
  const newLot = {
    ...data.lots[1],
    id: "water-new",
    quantity: 12,
    expiresOn: "2028-11-30",
    addedOn: TODAY,
  };
  const next = saveLot(data, newLot, historyChange());
  assert.equal(next.lots.filter((lot) => lot.productId === "water-2l").length, 4);
  assert.deepEqual(getLotDetails(next, newLot.id).lot, newLot);
  assert.equal(next.history.at(-1).delta, 12);
});

test("ロットの数量を編集すると増えた分だけ履歴に記録する", () => {
  const data = ledgerFixture();
  const next = saveLot(data, { ...data.lots[1], quantity: 8 }, historyChange());
  assert.equal(getLotDetails(next, "water-soon").lot.quantity, 8);
  assert.equal(next.history.at(-1).delta, 5);
});

test("数量を変えずにロットのメモを更新できる", () => {
  const data = ledgerFixture();
  const edited = { ...data.lots[1], note: "事務所の上段に退避" };
  const next = saveLot(data, edited, historyChange());
  assert.equal(getLotDetails(next, edited.id).lot.note, edited.note);
  assert.deepEqual(next.history, data.history);
});

test("ロットを移動しても数量と既存の履歴を引き継ぐ", () => {
  const data = ledgerFixture();
  const moved = { ...data.lots[0], locationId: "office" };
  const next = saveLot(data, moved, historyChange());
  const details = getLotDetails(next, moved.id);
  assert.equal(details.location.id, "office");
  assert.equal(details.lot.quantity, data.lots[0].quantity);
  assert.deepEqual(details.history, getLotDetails(data, moved.id).history);
});

for (const [description, invalidFields] of [
  ["存在しない保管場所", { locationId: "missing" }],
  ["存在しない品目", { productId: "missing" }],
  ["負数の数量", { quantity: -1 }],
  ["小数の数量", { quantity: 2.5 }],
  ["実在しない日付", { expiresOn: "2026-11-31" }],
  ["未来の登録日", { addedOn: "2026-12-01" }],
]) {
  test(`不正なロットを拒否: ${description}`, () => {
    const data = ledgerFixture();
    assert.throws(() => saveLot(data, { ...data.lots[1], ...invalidFields }, historyChange()));
  });
}

test("使用できる保管場所を追加できる", () => {
  const location = { id: "staff-room", name: "休憩室", note: "長椅子の下" };
  const next = saveLocation(ledgerFixture(), location);
  assert.deepEqual(
    next.locations.find((entry) => entry.id === location.id),
    location,
  );
});

test("保管場所を編集してもロットが同じ場所を参照する", () => {
  const data = ledgerFixture();
  const next = saveLocation(data, { ...data.locations[0], name: "備蓄倉庫の棚上段" });
  assert.equal(getLotDetails(next, "water-expired").location.name, "備蓄倉庫の棚上段");
  assert.deepEqual(next.lots, data.lots);
});

test("保管名が空白の場所を拒否する", () => {
  assert.throws(() => saveLocation(ledgerFixture(), { id: "blank", name: " ", note: "" }));
});

test("品が残っている場所を廃止できない", () => {
  const data = ledgerFixture();
  const before = structuredClone(data);
  assert.throws(() => removeLocation(data, "warehouse"));
  assert.deepEqual(data, before);
});

test("すべてのロットを移動した場所を廃止できる", () => {
  const data = ledgerFixture();
  const moved = saveLot(data, { ...data.lots.at(-1), locationId: "office" }, historyChange());
  const next = removeLocation(moved, "vehicle");
  assert.equal(
    next.locations.some((location) => location.id === "vehicle"),
    false,
  );
  assert.equal(getLotDetails(next, "lantern-no-expiry").location.id, "office");
});

test("分類名を変えると分類を参照する品目に反映する", () => {
  const next = saveCategory(ledgerFixture(), { id: "water", name: "飲料水" });
  assert.equal(getLotDetails(next, "water-expired").category.name, "飲料水");
});

test("未使用の分類を追加し廃止できる", () => {
  const data = ledgerFixture();
  const next = saveCategory(data, { id: "warmth", name: "防寒" });
  assert.equal(next.categories.length, data.categories.length + 1);
  assert.deepEqual(removeCategory(next, "warmth"), data);
});

test("品目が参照する分類の廃止を拒否する", () => {
  assert.throws(() => removeCategory(ledgerFixture(), "food"));
});

test("品目を変更すると既存ロットから見える目標も変わる", () => {
  const data = ledgerFixture();
  const next = saveProduct(data, { ...data.products[0], target: 15 });
  assert.equal(getLotDetails(next, "water-expired").product.target, 15);
  assert.equal(getLotDetails(next, "water-soon").product.target, 15);
});

for (const [description, invalidFields] of [
  ["分類が登録されていない", { categoryId: "missing" }],
  ["単位が空白", { unit: " " }],
  ["目標数が負数", { target: -1 }],
  ["目標数が小数", { target: 2.5 }],
]) {
  test(`不正な品目を拒否: ${description}`, () => {
    const data = ledgerFixture();
    assert.throws(() => saveProduct(data, { ...data.products[0], ...invalidFields }));
  });
}

test("同じ分類と単位では全角・半角や大文字の違いだけの品名を拒否する", () => {
  const data = ledgerFixture();
  const duplicate = { ...data.products[0], id: "same-water", name: " 保存水 ２ｌ " };
  assert.throws(() => saveProduct(data, duplicate));
});

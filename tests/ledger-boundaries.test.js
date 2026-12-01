const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isLedgerData } = require("../src/lib/backup.ts");
const { addDays, daysBetween, isCalendarDate } = require("../src/lib/dates.ts");
const { adjustQuantity, getLotDetails, saveLot, saveProduct } = require("../src/lib/items.ts");
const { removeLocation, saveLocation } = require("../src/lib/locations.ts");
const { summarizeLocations } = require("../src/lib/stats.ts");
const { summarizeProducts } = require("../src/lib/stock.ts");
const { TODAY, historyChange, ledgerFixture } = require("./fixtures.js");

for (const [description, input, valid] of [
  ["400で割り切れる世紀年のうるう日", "2000-02-29", true],
  ["400で割り切れない世紀年の2月29日", "2100-02-29", false],
  ["扱える最も古い日", "0001-01-01", true],
  ["扱える最も新しい日", "9999-12-31", true],
  ["西暦ゼロ", "0000-12-31", false],
  ["末尾に改行がある日付", "2026-11-30\n", false],
]) {
  test("日付の境界: " + description, () => {
    assert.equal(isCalendarDate(input), valid);
  });
}

for (const [description, date, offset] of [
  ["日付範囲の下限を下回る", "0001-01-01", -1],
  ["日付範囲の上限を上回る", "9999-12-31", 1],
  ["小数日を足す", TODAY, 0.5],
]) {
  test("日付の加減算を拒否: " + description, () => {
    assert.throws(() => addDays(date, offset));
  });
}

test("うるう日を含む2日間の差を計算する", () => {
  assert.equal(daysBetween("2000-02-28", "2000-03-01"), 2);
});

test("期限が当日から前日に変わると実効数量と目標不足が切り替わる", () => {
  const data = ledgerFixture();
  const lantern = data.lots.find((lot) => lot.id === "lantern-no-expiry");
  lantern.expiresOn = TODAY;
  const onExpiry = summarizeProducts(data, TODAY).find(({ product }) => product.id === "lantern");
  const afterExpiry = summarizeProducts(data, addDays(TODAY, 1)).find(
    ({ product }) => product.id === "lantern",
  );
  assert.deepEqual([onExpiry.quantity, onExpiry.effective, onExpiry.shortage], [1, 1, 0]);
  assert.deepEqual([afterExpiry.quantity, afterExpiry.effective, afterExpiry.shortage], [1, 0, 1]);
});

test("目標数がゼロでロットもない品目は不足とならない", () => {
  const data = ledgerFixture();
  const soup = data.products.find((product) => product.id === "soup");
  const updated = saveProduct(data, { ...soup, target: 0 });
  const summary = summarizeProducts(updated, TODAY).find(({ product }) => product.id === soup.id);
  assert.deepEqual([summary.target, summary.effective, summary.shortage], [0, 0, 0]);
});

test("全体目標を満たしていても保管場所の不足は残る", () => {
  const data = ledgerFixture();
  const updated = saveProduct(data, {
    ...data.products[0],
    target: 7,
    locationTargets: { warehouse: 5, office: 2 },
  });
  const [water] = summarizeProducts(updated, TODAY);
  assert.equal(water.shortage, 0);
  assert.deepEqual(
    water.locations.map(({ location, shortage }) => [location.id, shortage]),
    [
      ["warehouse", 1],
      ["office", 0],
    ],
  );
});

test("品目に対する明示的な配分がある場合、配分外の保管場所の目標はゼロ", () => {
  const data = ledgerFixture();
  const updated = saveProduct(data, {
    ...data.products[0],
    locationTargets: { office: 11 },
  });
  const [water] = summarizeProducts(updated, TODAY);
  assert.deepEqual(
    water.locations.map(({ location, target }) => [location.id, target]),
    [
      ["warehouse", 0],
      ["office", 11],
    ],
  );
});

test("ロット移動に伴って保管場所別の実効数量を更新する", () => {
  const data = ledgerFixture();
  const moved = saveLot(data, { ...data.lots[1], locationId: "warehouse" }, historyChange());
  const summaries = summarizeLocations(moved, TODAY);
  const warehouse = summaries.find(({ location }) => location.id === "warehouse");
  const office = summaries.find(({ location }) => location.id === "office");
  assert.equal(warehouse.products.find(({ product }) => product.id === "water-2l").effective, 7);
  assert.equal(
    office.products.some(({ product }) => product.id === "water-2l"),
    false,
  );
});

test("数量がゼロでも登録済みのロットを参照している保管場所の廃止を拒否する", () => {
  const data = adjustQuantity(ledgerFixture(), "lantern-no-expiry", -1, historyChange());
  assert.throws(() => removeLocation(data, "vehicle"), /移動/);
  assert.equal(getLotDetails(data, "lantern-no-expiry").location.id, "vehicle");
});

test("目標数ゼロの保管場所を廃止しても他の個別配分は保持する", () => {
  const data = ledgerFixture();
  const extra = { id: "retired", name: "予備棚", note: "" };
  const withLocation = saveLocation(data, extra);
  const withTarget = saveProduct(withLocation, {
    ...data.products[0],
    locationTargets: { warehouse: 11, retired: 0 },
  });
  const updated = removeLocation(withTarget, extra.id);
  assert.deepEqual(updated.products[0].locationTargets, { warehouse: 11 });
  assert.equal(isLedgerData(updated, TODAY), true);
});

test("正の個別目標がある保管場所の廃止後も品目の目標数は保持する", () => {
  const data = ledgerFixture();
  const extra = { id: "retired", name: "予備棚", note: "" };
  const withLocation = saveLocation(data, extra);
  const withTarget = saveProduct(withLocation, {
    ...data.products[0],
    locationTargets: { warehouse: 8, retired: 3 },
  });
  const updated = removeLocation(withTarget, extra.id);
  const [water] = summarizeProducts(updated, TODAY);
  assert.deepEqual(
    water.locations.map(({ target }) => target),
    [6, 5],
  );
  assert.equal(water.target, 11);
  assert.equal(isLedgerData(updated, TODAY), true);
});

test("全角と半角の違いだけの保管場所名を拒否する", () => {
  const data = saveLocation(ledgerFixture(), { id: "shelf", name: "棚Ａ", note: "" });
  assert.throws(() => saveLocation(data, { id: "another", name: " 棚a ", note: "" }), /同じ名前/);
});

test("残数ゼロにしたロットを補充しても過去の数量履歴を保持する", () => {
  const emptied = adjustQuantity(ledgerFixture(), "water-expired", -5, historyChange());
  const replenished = adjustQuantity(
    emptied,
    "water-expired",
    2,
    historyChange({ historyId: "refill" }),
  );
  const details = getLotDetails(replenished, "water-expired");
  assert.equal(details.lot.quantity, 2);
  assert.deepEqual(
    details.history.map(({ delta }) => delta),
    [2, -5, -2, 7],
  );
});

test("同じ履歴IDで数量変更を繰り返すと二度目を拒否する", () => {
  const change = historyChange();
  const first = adjustQuantity(ledgerFixture(), "water-soon", 2, change);
  assert.throws(() => adjustQuantity(first, "water-soon", 2, change), /履歴/);
  assert.equal(getLotDetails(first, "water-soon").lot.quantity, 5);
  assert.equal(first.history.filter(({ id }) => id === change.historyId).length, 1);
});

test("数量増減がゼロのときは数量変更を拒否する", () => {
  assert.throws(() => adjustQuantity(ledgerFixture(), "water-soon", 0, historyChange()), /増減数/);
});

test("登録済みロットを別品目に変更する操作を拒否する", () => {
  const data = ledgerFixture();
  const changed = { ...data.lots[1], productId: "rice" };
  assert.throws(() => saveLot(data, changed, historyChange()), /備蓄品を変更/);
});

test("初回の数量履歴より後にロットの登録日を変更する操作を拒否する", () => {
  const data = ledgerFixture();
  const changed = { ...data.lots[0], addedOn: "2026-10-11" };
  assert.throws(() => saveLot(data, changed, historyChange()), /数量履歴/);
});

test("残数ゼロでロットを新規登録しても数量変更履歴は増えない", () => {
  const data = ledgerFixture();
  const lot = { ...data.lots[1], id: "manual-empty", quantity: 0 };
  const updated = saveLot(data, lot, historyChange());
  assert.deepEqual(getLotDetails(updated, lot.id).history, []);
  assert.equal(updated.history.length, data.history.length);
});

for (const [description, collection] of [
  ["品目がない", "products"],
  ["分類がない", "categories"],
  ["保管場所がない", "locations"],
]) {
  test("参照先の" + description + "ロットは詳細を返さない", () => {
    const data = ledgerFixture();
    assert.equal(getLotDetails({ ...data, [collection]: [] }, "water-expired"), undefined);
  });
}

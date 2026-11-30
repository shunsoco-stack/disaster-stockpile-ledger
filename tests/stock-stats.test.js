const assert = require("node:assert/strict");
const { test } = require("node:test");
const { saveProduct } = require("../src/lib/items.ts");
const { summarizeCategories, summarizeLocations } = require("../src/lib/stats.ts");
const { effectiveQuantity, summarizeProducts } = require("../src/lib/stock.ts");
const { TODAY, ledgerFixture } = require("./fixtures.js");

const effectiveCases = [
  ["期限切れ", "2026-11-29", 0],
  ["期限当日", TODAY, 7],
  ["期限が翌日", "2026-12-01", 7],
  ["期限なし", null, 7],
];

for (const [description, expiresOn, expected] of effectiveCases) {
  test(`実効数量: ${description}`, () => {
    const lot = { ...ledgerFixture().lots[0], expiresOn, quantity: 7 };
    assert.equal(effectiveQuantity(lot, TODAY), expected);
  });
}

test("数量ゼロの有効なロットは実効数量がゼロ", () => {
  const lot = { ...ledgerFixture().lots[1], quantity: 0 };
  assert.equal(effectiveQuantity(lot, TODAY), 0);
});

test("同じ品目の複数ロットと複数の場所を合算する", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  assert.equal(water.product.name, "保存水 2L");
  assert.equal(water.quantity, 12);
  assert.equal(water.effective, 7);
  assert.equal(water.target, 11);
});

test("帳簿数量が目標以上でも実効数量が不足する場合を検出する", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  assert.ok(water.quantity > water.target);
  assert.equal(water.difference, -4);
  assert.equal(water.shortage, 4);
});

test("同じ品目の目標数はロットごとに繰り返し加算しない", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  assert.equal(
    water.locations.map((entry) => entry.target).reduce((sum, target) => sum + target),
    11,
  );
});

test("超過する品目の過不足は正で不足数はゼロ", () => {
  const rice = summarizeProducts(ledgerFixture(), TODAY).find(
    (entry) => entry.product.id === "rice",
  );
  assert.equal(rice.difference, 2);
  assert.equal(rice.shortage, 0);
});

test("目標と実効数量が等しい品目の過不足はゼロ", () => {
  const lantern = summarizeProducts(ledgerFixture(), TODAY).find(
    (entry) => entry.product.id === "lantern",
  );
  assert.equal(lantern.difference, 0);
  assert.equal(lantern.shortage, 0);
});

test("ロットがゼロの品目も目標不足として残る", () => {
  const soup = summarizeProducts(ledgerFixture(), TODAY).find(
    (entry) => entry.product.id === "soup",
  );
  assert.equal(soup.quantity, 0);
  assert.equal(soup.effective, 0);
  assert.equal(soup.shortage, 2);
});

test("保管場所ごとの数量内訳から期限切れの分を除外する", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  const warehouse = water.locations.find((entry) => entry.location.id === "warehouse");
  const office = water.locations.find((entry) => entry.location.id === "office");
  assert.equal(warehouse.quantity, 9);
  assert.equal(warehouse.effective, 4);
  assert.equal(office.quantity, 3);
  assert.equal(office.effective, 3);
});

test("配分の指定がないときは目標を登録場所に整数で配分する", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  assert.deepEqual(
    water.locations.map((entry) => [entry.location.id, entry.target]),
    [
      ["warehouse", 6],
      ["office", 5],
    ],
  );
});

test("場所ごとに配分した目標と実効数量を比較する", () => {
  const [water] = summarizeProducts(ledgerFixture(), TODAY);
  assert.deepEqual(
    water.locations.map((entry) => [entry.difference, entry.shortage]),
    [
      [-2, 2],
      [-2, 2],
    ],
  );
});

test("個別に入力した場所別目標数を使用する", () => {
  const data = ledgerFixture();
  const water = { ...data.products[0], locationTargets: { warehouse: 10, office: 1 } };
  const [summary] = summarizeProducts(saveProduct(data, water), TODAY);
  assert.deepEqual(
    summary.locations.map((entry) => [entry.location.id, entry.target, entry.difference]),
    [
      ["warehouse", 10, -6],
      ["office", 1, 2],
    ],
  );
});

test("登録ロットがない保管場所にも個別目標を設定できる", () => {
  const data = ledgerFixture();
  const water = { ...data.products[0], locationTargets: { warehouse: 5, office: 3, vehicle: 3 } };
  const [summary] = summarizeProducts(saveProduct(data, water), TODAY);
  const vehicle = summary.locations.find((entry) => entry.location.id === "vehicle");
  assert.equal(vehicle.quantity, 0);
  assert.equal(vehicle.shortage, 3);
});

for (const [description, locationTargets] of [
  ["合計が品目の目標と違う", { warehouse: 5, office: 5 }],
  ["未登録の保管場所", { warehouse: 9, missing: 2 }],
  ["負数の目標", { warehouse: 12, office: -1 }],
]) {
  test(`不正な場所別目標を拒否: ${description}`, () => {
    const data = ledgerFixture();
    assert.throws(() => saveProduct(data, { ...data.products[0], locationTargets }));
  });
}

test("分類集計では単位ごとに分けて表示する", () => {
  const food = summarizeCategories(ledgerFixture(), TODAY).find(
    (entry) => entry.category.id === "food",
  );
  assert.deepEqual(
    food.units.map((entry) => [entry.unit, entry.effective, entry.target]),
    [
      ["袋", 10, 8],
      ["缶", 0, 2],
    ],
  );
});

test("分類の目標達成数は品目ごとに数える", () => {
  const food = summarizeCategories(ledgerFixture(), TODAY).find(
    (entry) => entry.category.id === "food",
  );
  assert.equal(food.products.length, 2);
  assert.equal(food.metCount, 1);
});

test("保管場所の集計にはその場所にある製品の数量のみ含まれる", () => {
  const office = summarizeLocations(ledgerFixture(), TODAY).find(
    (entry) => entry.location.id === "office",
  );
  assert.deepEqual(
    office.products.map((entry) => [entry.product.id, entry.effective]),
    [
      ["water-2l", 3],
      ["rice", 10],
    ],
  );
  assert.equal(office.metCount, 1);
});

test("保管場所の集計で異なる単位の数量を足さない", () => {
  const office = summarizeLocations(ledgerFixture(), TODAY).find(
    (entry) => entry.location.id === "office",
  );
  assert.deepEqual(
    office.units.map((entry) => entry.unit),
    ["本", "袋"],
  );
});

test("ロットがない保管場所も集計対象に残る", () => {
  const data = ledgerFixture();
  data.locations.push({ id: "empty-shelf", name: "増設棚", note: "" });
  const empty = summarizeLocations(data, TODAY).find(
    (entry) => entry.location.id === "empty-shelf",
  );
  assert.deepEqual(empty.products, []);
  assert.deepEqual(empty.units, []);
  assert.equal(empty.metCount, 0);
});

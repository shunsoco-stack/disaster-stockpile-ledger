const assert = require("node:assert/strict");
const { test } = require("node:test");
const { parseBackup, serializeBackup } = require("../src/lib/backup.ts");
const { adjustQuantity } = require("../src/lib/items.ts");
const { readLedger, replaceLedger, STORAGE_KEY, updateLedger } = require("../src/lib/storage.ts");
const { TODAY, historyChange, ledgerFixture } = require("./fixtures.js");

function storageWith(t, initialValue) {
  let value = initialValue;
  return {
    getItem: t.mock.fn((key) => (key === STORAGE_KEY ? value : null)),
    setItem: t.mock.fn((key, nextValue) => {
      assert.equal(key, STORAGE_KEY);
      value = nextValue;
    }),
  };
}

test("時計を登録日より前に戻しても端末に保存した台帳をそのまま読む", (t) => {
  const data = ledgerFixture();
  const raw = serializeBackup(data);
  const storage = storageWith(t, raw);
  const fallback = () => assert.fail("既定データが呼ばれた");
  assert.deepEqual(readLedger(storage, fallback, "2026-08-01"), { data, recovered: false });
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.setItem.mock.callCount(), 0);
});

test("時計を数量履歴の日付より前に戻しても有効な保存データに追記できる", (t) => {
  const data = ledgerFixture();
  const storage = storageWith(t, serializeBackup(data));
  const change = historyChange({ date: "2026-10-25" });
  const fallback = () => assert.fail("既定データが呼ばれた");
  const updated = updateLedger(storage, fallback, (saved) => {
    assert.equal(saved.history.at(-1).date, "2026-11-10");
    return adjustQuantity(saved, "water-expired", 1, change);
  });
  assert.equal(updated.lots[0].quantity, 6);
  assert.deepEqual(updated.history.slice(0, data.history.length), data.history);
  assert.equal(updated.history.at(-1).date, change.date);
  assert.deepEqual(readLedger(storage, fallback, change.date).data, updated);
});

const invalidDate = ledgerFixture();
invalidDate.lots[0].addedOn = "2026-02-30";

for (const [description, raw] of [
  ["空文字", ""],
  ["空白のみ", " \n\t"],
  ["途中で切れたJSON", '{"version":1,'],
  ["未対応の台帳バージョン", JSON.stringify({ ...ledgerFixture(), version: 2 })],
  ["実在しない登録日", serializeBackup(invalidDate)],
]) {
  test("保存済みの内容が" + description + "のとき表示用データを返し元の文字列を保持する", (t) => {
    const storage = storageWith(t, raw);
    assert.deepEqual(readLedger(storage, ledgerFixture, TODAY), {
      data: ledgerFixture(),
      recovered: true,
    });
    const change = t.mock.fn((data) => data);
    assert.throws(() => updateLedger(storage, ledgerFixture, change));
    assert.equal(change.mock.callCount(), 0);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(storage.setItem.mock.callCount(), 0);
  });
}

for (const [description, invalidBackup, today] of [
  ["空のバックアップ", "", TODAY],
  ["構文が壊れたバックアップ", '{"lots":[}', TODAY],
  ["形式が異なるバックアップ", '{"version":2}', TODAY],
  ["現在の端末日付より先に作成されたデータ", serializeBackup(ledgerFixture()), "2026-08-01"],
]) {
  test("復元に失敗しても既存の台帳を保持する（" + description + "）", (t) => {
    const original = ledgerFixture();
    original.lots[0].note = "この端末で記入したメモ";
    const raw = serializeBackup(original);
    const storage = storageWith(t, raw);
    assert.throws(() => replaceLedger(storage, () => parseBackup(invalidBackup, today)));
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.equal(storage.setItem.mock.callCount(), 0);
  });
}

test("無効な復元データは壊れている保存内容も上書きしない", (t) => {
  const raw = '{"version":1,"locations"';
  const storage = storageWith(t, raw);
  assert.throws(() => replaceLedger(storage, () => parseBackup("null", TODAY)));
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.setItem.mock.callCount(), 0);
});

test("明示的に復元した正常なバックアップは壊れた保存内容と置き換えられる", (t) => {
  const storage = storageWith(t, "broken");
  const data = ledgerFixture();
  const restored = replaceLedger(storage, () => parseBackup(serializeBackup(data), TODAY));
  assert.deepEqual(restored, data);
  assert.deepEqual(readLedger(storage, ledgerFixture, TODAY), { data, recovered: false });
  assert.equal(storage.setItem.mock.callCount(), 1);
});

test("復元した台帳を保存する処理が失敗しても既存データを読み直せる", (t) => {
  const raw = serializeBackup(ledgerFixture());
  const setItem = t.mock.fn(() => {
    throw new Error("quota");
  });
  const storage = { getItem: () => raw, setItem };
  const restored = ledgerFixture();
  restored.lots[0].note = "バックアップのメモ";
  assert.throws(() => replaceLedger(storage, () => restored), /保存/);
  assert.equal(setItem.mock.callCount(), 1);
  assert.deepEqual(readLedger(storage, ledgerFixture, TODAY).data, ledgerFixture());
});

test("復元用の処理から構造が壊れた台帳が返ると保存を拒否する", (t) => {
  const raw = serializeBackup(ledgerFixture());
  const storage = storageWith(t, raw);
  const invalid = { ...ledgerFixture(), products: [] };
  assert.throws(() => replaceLedger(storage, () => invalid));
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.setItem.mock.callCount(), 0);
});

test("不正な数量変更を拒否した後も保存した元の台帳を保持する", (t) => {
  const raw = serializeBackup(ledgerFixture());
  const storage = storageWith(t, raw);
  assert.throws(() =>
    updateLedger(storage, ledgerFixture, (saved) =>
      adjustQuantity(saved, "water-expired", -6, historyChange()),
    ),
  );
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.setItem.mock.callCount(), 0);
});

test("変更処理から参照の壊れた台帳が返ると保存を拒否する", (t) => {
  const raw = serializeBackup(ledgerFixture());
  const storage = storageWith(t, raw);
  assert.throws(() => updateLedger(storage, ledgerFixture, (data) => ({ ...data, locations: [] })));
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.setItem.mock.callCount(), 0);
});

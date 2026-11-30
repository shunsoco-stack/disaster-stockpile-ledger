const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isLedgerData, parseBackup, serializeBackup } = require("../src/lib/backup.ts");
const { createCsv, createRotationMemo, csvFilename } = require("../src/lib/csv.ts");
const { readLedger, STORAGE_KEY, writeLedger } = require("../src/lib/storage.ts");
const { TODAY, ledgerFixture } = require("./fixtures.js");

test("正しい台帳をバックアップとして検証できる", () => {
  assert.equal(isLedgerData(ledgerFixture(), TODAY), true);
});

test("JSONの書き出しと読み込みで台帳の内容を復元できる", () => {
  const data = ledgerFixture();
  const json = serializeBackup(data);
  assert.equal(typeof json, "string");
  assert.deepEqual(parseBackup(json, TODAY), data);
});

test("構文が壊れたJSONの読み込みを拒否する", () => {
  assert.throws(() => parseBackup('{"version":', TODAY));
});

const invalidBackups = [
  [
    "対応していない版",
    (data) => {
      data.version = 2;
    },
  ],
  [
    "必要な履歴配列がない",
    (data) => {
      delete data.history;
    },
  ],
  [
    "配列の代わりにオブジェクトがある",
    (data) => {
      data.lots = {};
    },
  ],
  [
    "重複したロットID",
    (data) => {
      data.lots.push({ ...data.lots[0] });
    },
  ],
  [
    "重複した場所ID",
    (data) => {
      data.locations.push({ ...data.locations[0] });
    },
  ],
  [
    "重複した履歴ID",
    (data) => {
      data.history.push({ ...data.history[0] });
    },
  ],
  [
    "空の品名",
    (data) => {
      data.products[0].name = "";
    },
  ],
  [
    "未登録の分類を参照する品目",
    (data) => {
      data.products[0].categoryId = "missing";
    },
  ],
  [
    "未登録の場所を参照するロット",
    (data) => {
      data.lots[0].locationId = "missing";
    },
  ],
  [
    "未登録の品目を参照するロット",
    (data) => {
      data.lots[0].productId = "missing";
    },
  ],
  [
    "未登録のロットを参照する履歴",
    (data) => {
      data.history[0].lotId = "missing";
    },
  ],
  [
    "小数のロット数量",
    (data) => {
      data.lots[0].quantity = 2.5;
    },
  ],
  [
    "文字列のロット数量",
    (data) => {
      data.lots[0].quantity = "5";
    },
  ],
  [
    "負数のロット数量",
    (data) => {
      data.lots[0].quantity = -1;
    },
  ],
  [
    "目標数が負数",
    (data) => {
      data.products[0].target = -1;
    },
  ],
  [
    "実在しない期限",
    (data) => {
      data.lots[0].expiresOn = "2026-11-31";
    },
  ],
  [
    "実在しない履歴の日付",
    (data) => {
      data.history[0].date = "2026-02-29";
    },
  ],
  [
    "未来の登録日",
    (data) => {
      data.lots[1].addedOn = "2026-12-01";
    },
  ],
  [
    "未来の消費履歴",
    (data) => {
      data.history[1].date = "2026-12-01";
    },
  ],
];

for (const [description, mutate] of invalidBackups) {
  test(`バックアップの検証で拒否: ${description}`, () => {
    const invalid = ledgerFixture();
    mutate(invalid);
    assert.equal(isLedgerData(invalid, TODAY), false);
    assert.throws(() => parseBackup(JSON.stringify(invalid), TODAY));
  });
}

test("nullだけのJSONを拒否する", () => {
  assert.throws(() => parseBackup("null", TODAY));
});

test("CSVの先頭にUTF-8 BOMを付け、日本語の見出しを出力する", () => {
  const csv = createCsv(ledgerFixture(), TODAY);
  const bytes = Buffer.from(csv, "utf8");
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.match(csv, /^\uFEFF品名,分類,保管場所,数量,単位,/);
});

test("CSVをCRLFで区切りロットごとに1行を出力する", () => {
  const data = ledgerFixture();
  const csv = createCsv(data, TODAY);
  const rows = csv.trimEnd().split("\r\n");
  assert.equal(rows.length, data.lots.length + 1);
  assert.match(csv, /保存水 2L,水,事務所,3,本,/);
  assert.match(csv, /2026-12-04/);
});

test("CSV内に含まれるカンマ、改行、引用符をエスケープする", () => {
  const data = ledgerFixture();
  data.lots[0].note = '棚,箱\n「上段」"予備"';
  const csv = createCsv(data, TODAY);
  assert.ok(csv.includes('"棚,箱\n「上段」""予備"""'));
});

test("ロットがなくてもCSVの見出しとBOMを出力する", () => {
  const data = { ...ledgerFixture(), lots: [], history: [] };
  assert.equal(createCsv(data, TODAY).trimEnd().split("\r\n").length, 1);
  assert.ok(createCsv(data, TODAY).startsWith("\uFEFF"));
});

for (const [day, expected] of [
  ["2026-11-30", "防災備蓄_2026-11-30.csv"],
  ["2027-01-01", "防災備蓄_2027-01-01.csv"],
]) {
  test(`CSV名に指定された日本時間の日付を使う: ${day}`, () => {
    assert.equal(csvFilename(day), expected);
  });
}

test("入れ替えメモには古い順で期限切れと期限の近いロットが載る", () => {
  const memo = createRotationMemo(ledgerFixture(), TODAY);
  const expired = memo.indexOf("2026-11-29");
  const soon = memo.indexOf("2026-12-04");
  const within90 = memo.indexOf("2027-01-20");
  assert.ok(expired >= 0 && expired < soon && soon < within90);
  assert.ok(memo.includes("備蓄倉庫"));
  assert.ok(memo.includes("事務所"));
});

test("入れ替えメモでは期限が先の品と期限なしの品を省く", () => {
  const memo = createRotationMemo(ledgerFixture(), TODAY);
  assert.equal(memo.includes("2027-10-05"), false);
  assert.equal(memo.includes("LEDランタン"), false);
});

test("入れ替えメモでは処理済みで残数ゼロのロットを省く", () => {
  const data = ledgerFixture();
  data.lots[0].quantity = 0;
  assert.equal(createRotationMemo(data, TODAY).includes("2026-11-29"), false);
});

function memoryStorage(entries = []) {
  const values = new Map(entries);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test("初回は既定データを読み込み通常の初期化として扱う", () => {
  const storage = memoryStorage();
  const result = readLedger(storage, ledgerFixture, TODAY);
  assert.deepEqual(result, { data: ledgerFixture(), recovered: false });
});

test("検証できる保存データがあれば既定データは生成しない", () => {
  const data = ledgerFixture();
  data.locations[0].note = "補充の目印";
  const storage = memoryStorage([[STORAGE_KEY, serializeBackup(data)]]);
  const result = readLedger(storage, () => assert.fail("既定データが呼ばれた"), TODAY);
  assert.deepEqual(result, { data, recovered: false });
});

test("壊れた保存データの代わりに既定データを返し通知できるようにする", () => {
  const storage = memoryStorage([[STORAGE_KEY, '{"version":0}']]);
  assert.deepEqual(readLedger(storage, ledgerFixture, TODAY), {
    data: ledgerFixture(),
    recovered: true,
  });
});

test("保存領域の読み込みが拒否されても既定データに復旧できる", () => {
  const storage = {
    getItem() {
      throw new Error("denied");
    },
  };
  assert.deepEqual(readLedger(storage, ledgerFixture, TODAY), {
    data: ledgerFixture(),
    recovered: true,
  });
});

test("指定キーに保存した台帳を読み直せる", () => {
  const storage = memoryStorage();
  const data = ledgerFixture();
  assert.equal(STORAGE_KEY, "dsl:v1");
  writeLedger(storage, data);
  assert.deepEqual(parseBackup(storage.getItem("dsl:v1"), TODAY), data);
});

test("保存容量を超えた場合は呼び出し側が失敗を扱える", () => {
  const storage = {
    setItem() {
      throw new Error("quota");
    },
  };
  assert.throws(() => writeLedger(storage, ledgerFixture()), /quota/);
});

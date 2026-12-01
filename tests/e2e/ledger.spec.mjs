import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const itemName = "非常用の補水ゼリー（テスト用）";
const storageKey = "dsl:v1";
const fixedTime = new Date("2026-12-01T12:00:00+09:00");

async function fillNewLot(page) {
  await page.goto("/items/new");
  await page.getByRole("radio", { name: "新しい備蓄品" }).check();
  await page.getByLabel("品名", { exact: true }).fill(itemName);
  await page.getByLabel("単位", { exact: true }).fill("個");
  await page.getByLabel("保管場所", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("数量", { exact: true }).fill("3");
  await page.getByLabel("入れた日").fill("2026-11-20");
  await page.getByLabel("賞味・使用期限").fill("2027-02-01");
}

async function searchForTestLot(page) {
  await page.goto("/items");
  await page.getByRole("searchbox", { name: "品名で検索" }).fill(itemName);
  return page.getByRole("link", { name: itemName, exact: true });
}

async function readStoredLedger(page) {
  return page.evaluate((key) => localStorage.getItem(key), storageKey);
}

for (const width of [375, 390]) {
  test(`${width}pxで主要画面を表示し、ページ全体が横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const screens = [
      ["/", "今日の備蓄チェック"],
      ["/items", "備蓄ロット"],
      ["/items/new", "ロット情報"],
      ["/locations", "保管場所を追加"],
      ["/stats", "品目の内訳"],
      ["/backup", "データを書き出す"],
      ["/about", "このデモについて"],
    ];

    for (const [pathname, heading] of screens) {
      await test.step(heading, async () => {
        await page.goto(pathname);
        await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", "ja");
        await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
          .toBeLessThanOrEqual(width);
      });
    }

    const navigation = page.getByRole("navigation", { name: "下部メニュー" });
    const navigationLinks = navigation.getByRole("link");
    await expect(navigationLinks).toHaveCount(6);
    for (const link of await navigationLinks.all()) {
      const size = await link.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(44);
      expect(size?.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("既存品のロットを二重送信しても一件だけ登録される", async ({ page }) => {
  await page.goto("/items/new");
  await page.getByLabel("備蓄品を選ぶ").selectOption({ index: 1 });
  await page.getByLabel("保管場所", { exact: true }).selectOption({ index: 1 });
  const note = "二重送信の確認用";
  await page.getByLabel("配置・ロットのメモ").fill(note);
  await page.getByRole("button", { name: "ロットを登録する" }).evaluate((button) => {
    button.form.requestSubmit(button);
    button.form.requestSubmit(button);
  });

  await expect(page.getByText(note, { exact: true })).toBeVisible();
  const saved = JSON.parse(await readStoredLedger(page));
  expect(saved.lots.filter((lot) => lot.note === note)).toHaveLength(1);
});

test("新規登録し、期限と数量の変更を再読み込み後も保持する", async ({ page }) => {
  await page.clock.setFixedTime(fixedTime);
  await fillNewLot(page);
  await page.getByRole("button", { name: "ロットを登録する" }).click();

  await expect(page.getByRole("heading", { name: itemName, level: 1 })).toBeVisible();
  const detailURL = page.url();
  await expect(page.getByText("90日以内", { exact: true })).toBeVisible();
  await page.getByLabel("賞味・使用期限").fill("2026-11-30");
  await page.getByRole("button", { name: "ロットの情報を保存" }).click();
  await expect(page.getByText("期限切れ", { exact: true })).toBeVisible();
  await page.getByLabel("増減数").fill("-3");
  await page.getByLabel("変更のメモ").fill("備蓄の入れ替え");
  await page.getByRole("button", { name: "数量の変更を記録" }).click();
  await expect(page.getByText("備蓄の入れ替え", { exact: true })).toBeVisible();

  const lotLink = await searchForTestLot(page);
  await expect(lotLink).toHaveCount(0);
  await expect(page.getByText(/^0\s*ロット$/)).toBeVisible();
  await page.getByRole("checkbox", { name: "残数0のロットを含める" }).check();
  await expect(lotLink).toHaveCount(1);

  await page.goto(detailURL);
  await expect(page.getByText("期限切れ", { exact: true })).toBeVisible();
  await expect(page.getByText("備蓄の入れ替え", { exact: true })).toBeVisible();
});

test("バックアップを往復し、壊れたJSONで現在の台帳を上書きしない", async ({ page }) => {
  await page.clock.setFixedTime(fixedTime);
  await fillNewLot(page);
  await page.getByRole("button", { name: "ロットを登録する" }).click();
  await expect(page.getByRole("heading", { name: itemName, level: 1 })).toBeVisible();
  const before = await readStoredLedger(page);
  expect(before).toContain(itemName);

  await page.goto("/backup");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "バックアップを書き出す（JSON）" }).click();
  const download = await downloadEvent;
  const filename = download.suggestedFilename();
  const contents = await readFile(await download.path());
  expect(filename).toMatch(/\.json$/);
  expect(JSON.parse(contents.toString("utf8"))).toEqual(JSON.parse(before));

  const fileInput = page.getByLabel("バックアップを読み込む（JSON）");
  await fileInput.setInputFiles({
    name: "壊れたバックアップ.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("JSON");
  await expect(page.getByRole("button", { name: "このバックアップで復元" })).toHaveCount(0);
  expect(await readStoredLedger(page)).toBe(before);

  await page.getByRole("button", { name: "既定データに戻す", exact: true }).click();
  await page.getByRole("button", { name: "デモデータに戻す", exact: true }).click();
  await expect.poll(() => readStoredLedger(page)).not.toContain(itemName);

  await fileInput.setInputFiles({ name: filename, mimeType: "application/json", buffer: contents });
  await expect(page.getByText(filename, { exact: true })).toBeVisible();
  const beforeRestore = await readStoredLedger(page);
  expect(beforeRestore).not.toContain(itemName);
  await page.getByRole("button", { name: "このバックアップで復元" }).click();
  await expect.poll(() => readStoredLedger(page)).toBe(before);
  await expect(await searchForTestLot(page)).toBeVisible();
});

test("短い画面の初期化ダイアログをキーボードで安全に閉じられる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 375 });
  await page.goto("/backup");
  const trigger = page.getByRole("button", { name: "既定データに戻す", exact: true });
  await expect(trigger).toBeEnabled();
  const before = await readStoredLedger(page);

  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "台帳を初期化しますか？" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "キャンセル" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect
    .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await readStoredLedger(page)).toBe(before);
});

test("存在しないロットと保管場所の詳細URLから一覧に戻れる", async ({ page }) => {
  const cases = [
    ["items", "ロットが見つかりません", "備蓄一覧に戻る"],
    ["locations", "保管場所が見つかりません", "保管場所に戻る"],
  ];

  for (const [section, heading, link] of cases) {
    for (const suffix of ["unknown-e2e-id", "lookup?id=unknown-e2e-id"]) {
      await page.goto(`/${section}/${suffix}`);
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
      await expect(page.getByRole("link", { name: link })).toHaveAttribute("href", `/${section}`);
    }
  }
});

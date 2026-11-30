const TODAY = "2026-11-30";

function ledgerFixture() {
  return {
    version: 1,
    categories: [
      { id: "water", name: "水" },
      { id: "food", name: "食料" },
      { id: "lighting", name: "ライト・電池" },
    ],
    locations: [
      { id: "warehouse", name: "備蓄倉庫", note: "棚の下段" },
      { id: "office", name: "事務所", note: "入口横のキャビネット" },
      { id: "vehicle", name: "車載セット", note: "荷室の箱" },
    ],
    products: [
      { id: "water-2l", name: "保存水 2L", categoryId: "water", unit: "本", target: 11 },
      { id: "rice", name: "アルファ化米", categoryId: "food", unit: "袋", target: 8 },
      { id: "soup", name: "野菜スープ缶", categoryId: "food", unit: "缶", target: 2 },
      { id: "lantern", name: "LEDランタン", categoryId: "lighting", unit: "台", target: 1 },
    ],
    lots: [
      {
        id: "water-expired",
        productId: "water-2l",
        locationId: "warehouse",
        quantity: 5,
        expiresOn: "2026-11-29",
        addedOn: "2026-10-10",
        note: "入れ替え対象",
      },
      {
        id: "water-soon",
        productId: "water-2l",
        locationId: "office",
        quantity: 3,
        expiresOn: "2026-12-04",
        addedOn: "2026-11-01",
        note: "事務所の開口側",
      },
      {
        id: "water-later",
        productId: "water-2l",
        locationId: "warehouse",
        quantity: 4,
        expiresOn: "2027-10-05",
        addedOn: "2026-11-05",
        note: "未開封の補充分",
      },
      {
        id: "rice-soon",
        productId: "rice",
        locationId: "office",
        quantity: 10,
        expiresOn: "2027-01-20",
        addedOn: "2026-10-01",
        note: "箱の奥側",
      },
      {
        id: "lantern-no-expiry",
        productId: "lantern",
        locationId: "vehicle",
        quantity: 1,
        expiresOn: null,
        addedOn: "2026-08-15",
        note: "取扱説明書を同封",
      },
    ],
    history: [
      {
        id: "history-water-initial",
        lotId: "water-expired",
        date: "2026-10-10",
        delta: 7,
        note: "初回納入",
      },
      {
        id: "history-water-drill",
        lotId: "water-expired",
        date: "2026-11-10",
        delta: -2,
        note: "防災訓練で開封",
      },
    ],
  };
}

function historyChange(overrides = {}) {
  return { date: TODAY, historyId: "history-new", note: "入れ替え作業", ...overrides };
}

module.exports = { TODAY, ledgerFixture, historyChange };

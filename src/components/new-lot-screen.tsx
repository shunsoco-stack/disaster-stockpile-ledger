"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type FormEvent } from "react";
import { createId } from "@/lib/id";
import { saveCategory, saveLot, saveProduct } from "@/lib/items";
import { detailPath, staticExport } from "@/lib/paths";
import type { LedgerData } from "@/lib/types";
import { useLedger } from "./ledger-provider";
import { BackLink, Feedback, Loading, PageHeading, errorMessage, valueOf } from "./ui";

export function NewLotScreen() {
  const { snapshot } = useLedger();

  return (
    <div className="stack">
      <BackLink href="/items">備蓄一覧に戻る</BackLink>
      <PageHeading
        title="ロットを登録"
        description="備蓄品を選び、数量・保管場所・期限を記録します。"
      />
      {snapshot ? (
        snapshot.data.locations.length > 0 ? (
          <Suspense fallback={<Loading />}>
            <PrefilledLotForm data={snapshot.data} today={snapshot.today} />
          </Suspense>
        ) : (
          <section className="panel stack">
            <p>ロットを登録するには、少なくとも1件の保管場所が必要です。</p>
            <BackLink href="/locations">保管場所を登録する</BackLink>
          </section>
        )
      ) : (
        <Loading />
      )}
    </div>
  );
}

type NewLotFormProps = { data: LedgerData; today: string };

function PrefilledLotForm(props: NewLotFormProps) {
  const parameters = useSearchParams();
  return (
    <NewLotForm
      {...props}
      key={parameters.toString()}
      defaultProduct={parameters.get("product") ?? ""}
      defaultLocation={parameters.get("location") ?? ""}
    />
  );
}

function NewLotForm({
  data,
  today,
  defaultProduct,
  defaultLocation,
}: NewLotFormProps & { defaultProduct: string; defaultLocation: string }) {
  const router = useRouter();
  const { update } = useLedger();
  const [createProduct, setCreateProduct] = useState(false);
  const newProduct = data.products.length === 0 || createProduct;
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      const fields = new FormData(event.currentTarget);
      const id = createId("lot");
      update((current, currentDate) => {
        const result = newProduct
          ? registerProduct(current, fields)
          : { data: current, productId: valueOf(fields, "product") };

        return saveLot(
          result.data,
          {
            id,
            productId: result.productId,
            locationId: valueOf(fields, "location"),
            quantity: Number(valueOf(fields, "quantity")),
            expiresOn: valueOf(fields, "expiresOn") || null,
            addedOn: valueOf(fields, "addedOn"),
            note: valueOf(fields, "note"),
          },
          { date: currentDate, historyId: createId("history"), note: "ロットを登録" },
        );
      });
      const href = detailPath("items", id);
      if (staticExport) window.location.assign(href);
      else router.push(href);
    } catch (caught) {
      submitting.current = false;
      setSaving(false);
      setError(errorMessage(caught));
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <section className="panel stack">
        <h2>備蓄品</h2>
        {data.products.length > 0 && (
          <fieldset className="form-actions">
            <legend className="visually-hidden">登録方法</legend>
            <label className="form-actions">
              <input
                type="radio"
                name="mode"
                checked={!newProduct}
                onChange={() => setCreateProduct(false)}
              />
              既存の備蓄品
            </label>
            <label className="form-actions">
              <input
                type="radio"
                name="mode"
                checked={newProduct}
                onChange={() => setCreateProduct(true)}
              />
              新しい備蓄品
            </label>
          </fieldset>
        )}
        {newProduct ? (
          <NewProductFields data={data} />
        ) : (
          <label className="field">
            <span>備蓄品を選ぶ</span>
            <select
              name="product"
              defaultValue={
                data.products.some(({ id }) => id === defaultProduct) ? defaultProduct : ""
              }
              required
            >
              <option value="" disabled>
                備蓄品を選択
              </option>
              {data.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} （
                  {data.categories.find(({ id }) => id === product.categoryId)?.name}・
                  {product.unit}）
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      <section className="panel stack">
        <h2>ロット情報</h2>
        <div className="form-grid">
          <label className="field">
            <span>保管場所</span>
            <select
              name="location"
              defaultValue={
                data.locations.some(({ id }) => id === defaultLocation) ? defaultLocation : ""
              }
              required
            >
              <option value="" disabled>
                保管場所を選択
              </option>
              {data.locations.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>数量</span>
            <input name="quantity" type="number" min="0" step="1" defaultValue="1" required />
          </label>
          <label className="field">
            <span>入れた日</span>
            <input name="addedOn" type="date" defaultValue={today} max={today} required />
          </label>
          <label className="field">
            <span>賞味・使用期限</span>
            <input name="expiresOn" type="date" />
            <small className="muted">期限がない場合は空欄にします。</small>
          </label>
        </div>
        <label className="field">
          <span>配置・ロットのメモ</span>
          <textarea name="note" rows={3} />
        </label>
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={saving}>
            ロットを登録する
          </button>
        </div>
        <Feedback error={error} message={saving ? "ロットの詳細画面を開いています。" : ""} />
      </section>
    </form>
  );
}

function NewProductFields({ data }: { data: LedgerData }) {
  const [category, setCategory] = useState(data.categories[0]?.id ?? "");

  return (
    <div className="form-grid">
      <label className="field">
        <span>品名</span>
        <input name="name" required />
      </label>
      <label className="field">
        <span>単位</span>
        <input name="unit" placeholder="本、個、袋など" required />
      </label>
      <label className="field">
        <span>分類</span>
        <select
          name="category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {data.categories.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          <option value="">新しい分類を作る</option>
        </select>
      </label>
      {!category && (
        <label className="field">
          <span>新しい分類名</span>
          <input name="categoryName" required />
        </label>
      )}
      <label className="field">
        <span>品目全体の目標数</span>
        <input name="target" type="number" min="0" step="1" defaultValue="0" required />
      </label>
    </div>
  );
}

function registerProduct(data: LedgerData, fields: FormData) {
  const selectedCategory = valueOf(fields, "category");
  const categoryId = selectedCategory || createId("category");
  const productId = createId("product");
  const categorized = selectedCategory
    ? data
    : saveCategory(data, { id: categoryId, name: valueOf(fields, "categoryName") });

  return {
    productId,
    data: saveProduct(categorized, {
      id: productId,
      name: valueOf(fields, "name"),
      categoryId,
      unit: valueOf(fields, "unit"),
      target: Number(valueOf(fields, "target")),
    }),
  };
}

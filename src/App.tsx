import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  Laptop,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
} from "lucide-react";
import { auth, db, googleProvider } from "./firebase";
import type {
  Asset,
  AssetCategory,
  AssetFormInput,
  AssetStatus,
} from "./types/asset";

const categoryLabels: Record<AssetCategory, string> = {
  pc: "PC",
  smartphone: "スマートフォン",
  monitor: "モニター",
  peripheral: "周辺機器",
  license: "ソフトウェアライセンス",
  furniture: "什器・備品",
  other: "その他",
};

const statusLabels: Record<AssetStatus, string> = {
  available: "利用可能",
  lending: "貸出中",
  maintenance: "修理・点検中",
  broken: "故障中",
  disposed: "廃棄済み",
};

const statusClasses: Record<AssetStatus, string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  lending: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  broken: "bg-rose-50 text-rose-700 border-rose-200",
  disposed: "bg-slate-100 text-slate-600 border-slate-200",
};

const emptyForm: AssetFormInput = {
  assetNo: "",
  name: "",
  category: "pc",
  status: "available",
  assignedTo: "",
  location: "",
  purchaseDate: "",
  warrantyUntil: "",
  lastInventoryDate: "",
  memo: "",
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState<AssetFormInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AssetStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | AssetCategory>(
    "all"
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setAssets([]);
      return;
    }

    const assetsRef = collection(db, "users", user.uid, "assets");
    const assetsQuery = query(assetsRef, orderBy("updatedAt", "desc"));

    const unsubscribe = onSnapshot(assetsQuery, (snapshot) => {
      const nextAssets = snapshot.docs.map((document) => {
        return {
          id: document.id,
          ...document.data(),
        } as Asset;
      });

      setAssets(nextAssets);
    });

    return () => unsubscribe();
  }, [user]);

  const stats = useMemo(() => {
    const today = new Date();
    const inThirtyDays = new Date();
    inThirtyDays.setDate(today.getDate() + 30);

    const warrantyExpiring = assets.filter((asset) => {
      if (!asset.warrantyUntil) return false;
      const warrantyDate = new Date(asset.warrantyUntil);
      return warrantyDate >= today && warrantyDate <= inThirtyDays;
    }).length;

    const inventoryNeeded = assets.filter((asset) => {
      if (!asset.lastInventoryDate) return true;
      const inventoryDate = new Date(asset.lastInventoryDate);
      const diffMs = today.getTime() - inventoryDate.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      return diffDays >= 90;
    }).length;

    return {
      total: assets.length,
      lending: assets.filter((asset) => asset.status === "lending").length,
      broken: assets.filter((asset) => asset.status === "broken").length,
      maintenance: assets.filter((asset) => asset.status === "maintenance")
        .length,
      warrantyExpiring,
      inventoryNeeded,
    };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesKeyword =
        !keyword ||
        asset.assetNo.toLowerCase().includes(keyword) ||
        asset.name.toLowerCase().includes(keyword) ||
        asset.assignedTo.toLowerCase().includes(keyword) ||
        asset.location.toLowerCase().includes(keyword) ||
        asset.memo.toLowerCase().includes(keyword);

      const matchesStatus =
        statusFilter === "all" || asset.status === statusFilter;

      const matchesCategory =
        categoryFilter === "all" || asset.category === categoryFilter;

      return matchesKeyword && matchesStatus && matchesCategory;
    });
  }, [assets, searchText, statusFilter, categoryFilter]);

  const handleLogin = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleChange = (
    key: keyof AssetFormInput,
    value: AssetFormInput[keyof AssetFormInput]
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!user) return;

    if (!form.assetNo.trim() || !form.name.trim()) {
      alert("管理番号と資産名は必須です。");
      return;
    }

    setIsSaving(true);

    try {
      const now = new Date().toISOString();

      if (editingId) {
        const assetRef = doc(db, "users", user.uid, "assets", editingId);
        await updateDoc(assetRef, {
          ...form,
          updatedAt: now,
        });
      } else {
        const assetsRef = collection(db, "users", user.uid, "assets");
        await addDoc(assetsRef, {
          ...form,
          createdAt: now,
          updatedAt: now,
        });
      }

      resetForm();
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (asset: Asset) => {
    setEditingId(asset.id);
    setForm({
      assetNo: asset.assetNo,
      name: asset.name,
      category: asset.category,
      status: asset.status,
      assignedTo: asset.assignedTo,
      location: asset.location,
      purchaseDate: asset.purchaseDate,
      warrantyUntil: asset.warrantyUntil,
      lastInventoryDate: asset.lastInventoryDate,
      memo: asset.memo,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (assetId: string) => {
    if (!user) return;

    const ok = confirm("この資産データを削除しますか？");
    if (!ok) return;

    await deleteDoc(doc(db, "users", user.uid, "assets", assetId));
  };

  const handleExportCsv = () => {
    const headers = [
      "管理番号",
      "資産名",
      "カテゴリ",
      "ステータス",
      "利用者",
      "保管場所",
      "購入日",
      "保証期限",
      "最終棚卸日",
      "メモ",
    ];

    const rows = filteredAssets.map((asset) => [
      asset.assetNo,
      asset.name,
      categoryLabels[asset.category],
      statusLabels[asset.status],
      asset.assignedTo,
      asset.location,
      asset.purchaseDate,
      asset.warrantyUntil,
      asset.lastInventoryDate,
      asset.memo,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "it-asset-vision-assets.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-3xl bg-white px-8 py-6 shadow-sm">
          読み込み中...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-6 py-10 text-white">
        <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <section>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-blue-100">
                <Laptop size={16} />
                社内IT資産・備品管理システム
              </div>

              <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
                IT Asset Vision
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-200">
                PC・スマートフォン・周辺機器・ライセンスなどの社内資産を
                登録、貸出、修理、棚卸まで一元管理するポートフォリオ向け業務アプリです。
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <FeatureCard title="Firestore保存" text="ログインユーザーごとに資産データを保存" />
                <FeatureCard title="CSV出力" text="管理台帳として出力可能" />
                <FeatureCard title="業務感UI" text="社内SE・総務向けの実務画面" />
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/10 p-6 shadow-2xl backdrop-blur">
              <div className="rounded-2xl bg-white p-6 text-slate-900">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
                  <Boxes />
                </div>

                <h2 className="text-2xl font-bold">Googleログイン</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Firebase Authenticationでログインし、Firestoreに資産情報を保存します。
                </p>

                <button
                  onClick={handleLogin}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <LogIn size={18} />
                  Googleでログイン
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <Laptop />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  IT Asset Vision
                </h1>
                <p className="text-sm text-slate-500">
                  社内IT資産・備品管理システム
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-500">{user.email}</p>
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut size={16} />
              ログアウト
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <StatCard icon={<Boxes />} label="総資産数" value={stats.total} />
          <StatCard icon={<ClipboardList />} label="貸出中" value={stats.lending} />
          <StatCard icon={<Wrench />} label="修理・点検中" value={stats.maintenance} />
          <StatCard icon={<AlertTriangle />} label="故障中" value={stats.broken} />
          <StatCard
            icon={<AlertTriangle />}
            label="保証期限30日以内"
            value={stats.warrantyExpiring}
          />
          <StatCard
            icon={<CheckCircle2 />}
            label="棚卸確認が必要"
            value={stats.inventoryNeeded}
          />
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[420px_1fr]">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingId ? "資産情報を編集" : "資産を登録"}
                </h2>
                <p className="text-sm text-slate-500">
                  PC・スマホ・備品・ライセンスを台帳化します。
                </p>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  解除
                </button>
              )}
            </div>

            <div className="grid gap-4">
              <Input
                label="管理番号"
                value={form.assetNo}
                onChange={(value) => handleChange("assetNo", value)}
                placeholder="例：PC-2026-001"
              />

              <Input
                label="資産名"
                value={form.name}
                onChange={(value) => handleChange("name", value)}
                placeholder="例：Lenovo ThinkPad E14"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="カテゴリ"
                  value={form.category}
                  onChange={(value) =>
                    handleChange("category", value as AssetCategory)
                  }
                  options={categoryLabels}
                />

                <Select
                  label="ステータス"
                  value={form.status}
                  onChange={(value) =>
                    handleChange("status", value as AssetStatus)
                  }
                  options={statusLabels}
                />
              </div>

              <Input
                label="利用者・貸出先"
                value={form.assignedTo}
                onChange={(value) => handleChange("assignedTo", value)}
                placeholder="例：営業部 佐藤さん"
              />

              <Input
                label="保管場所"
                value={form.location}
                onChange={(value) => handleChange("location", value)}
                placeholder="例：本社3F 情シス棚A"
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="購入日"
                  type="date"
                  value={form.purchaseDate}
                  onChange={(value) => handleChange("purchaseDate", value)}
                />

                <Input
                  label="保証期限"
                  type="date"
                  value={form.warrantyUntil}
                  onChange={(value) => handleChange("warrantyUntil", value)}
                />

                <Input
                  label="最終棚卸日"
                  type="date"
                  value={form.lastInventoryDate}
                  onChange={(value) => handleChange("lastInventoryDate", value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  メモ
                </label>
                <textarea
                  value={form.memo}
                  onChange={(event) => handleChange("memo", event.target.value)}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="故障履歴、貸出時の注意、付属品など"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus size={18} />
                {isSaving
                  ? "保存中..."
                  : editingId
                    ? "更新する"
                    : "登録する"}
              </button>
            </div>
          </form>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">資産一覧</h2>
                <p className="text-sm text-slate-500">
                  検索・絞り込み・CSV出力に対応しています。
                </p>
              </div>

              <button
                onClick={handleExportCsv}
                disabled={filteredAssets.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={17} />
                CSV出力
              </button>
            </div>

            <div className="mt-5 grid gap-3 xl:grid-cols-[1fr_180px_220px]">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 py-3 pl-11 pr-4 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                  placeholder="管理番号・資産名・利用者で検索"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as "all" | AssetStatus)
                }
                className="rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              >
                <option value="all">全ステータス</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(event.target.value as "all" | AssetCategory)
                }
                className="rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              >
                <option value="all">全カテゴリ</option>
                {Object.entries(categoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 grid gap-3">
              {filteredAssets.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="font-bold text-slate-700">
                    まだ資産データがありません
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    左のフォームからPCや備品を登録してください。
                  </p>
                </div>
              ) : (
                filteredAssets.map((asset) => (
                  <article
                    key={asset.id}
                    className="rounded-3xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/30"
                  >
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div>
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            {asset.assetNo}
                          </span>
                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-bold ${statusClasses[asset.status]}`}
                          >
                            {statusLabels[asset.status]}
                          </span>
                          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                            {categoryLabels[asset.category]}
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900">
                          {asset.name}
                        </h3>

                        <div className="mt-3 grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                          <p>
                            <span className="font-semibold text-slate-800">
                              利用者：
                            </span>
                            {asset.assignedTo || "未設定"}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">
                              保管場所：
                            </span>
                            {asset.location || "未設定"}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">
                              保証期限：
                            </span>
                            {asset.warrantyUntil || "未設定"}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">
                              最終棚卸：
                            </span>
                            {asset.lastInventoryDate || "未設定"}
                          </p>
                        </div>

                        {asset.memo && (
                          <p className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                            {asset.memo}
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(asset)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil size={15} />
                          編集
                        </button>

                        <button
                          onClick={() => handleDelete(asset.id)}
                          className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 size={15} />
                          削除
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        </section>
      </main>
    </div>
  );
}

function FeatureCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
      <p className="font-bold text-white">{title}</p>
      <p className="mt-1 text-sm leading-6 text-blue-100">{text}</p>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
        {icon}
      </div>
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
      />
    </div>
  );
}

function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: string) => void;
  options: Record<string, string>;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
      >
        {Object.entries(options).map(([optionValue, labelText]) => (
          <option key={optionValue} value={optionValue}>
            {labelText}
          </option>
        ))}
      </select>
    </div>
  );
}

export default App;
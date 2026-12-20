"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  Check,
  CircleAlert,
  CircleDollarSign,
  ClipboardList,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LoaderCircle,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Save,
  Settings2,
  ShoppingBag,
  Store,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { AmarPatherProduct, AmarPatherSettings } from "@/lib/amar-pather";

type AdminOrder = {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  delivery_address: string | null;
  delivery_district: string | null;
  delivery_postal_code: string | null;
  payment_method: "cash_on_delivery" | "upi";
  payment_reference: string | null;
  payment_status: "pending" | "paid" | "refunded";
  order_status: "placed" | "processing" | "shipped" | "complete" | "cancelled";
  total_amount: number;
  created_at: string;
  items: { id: string; product_name: string; quantity: number; unit_price: number; line_total: number }[];
};

type SalesDay = { date: string; sales: number };
type TopProduct = { name: string; quantity: number; sales: number };
type AdminSummary = {
  order_count: number;
  paid_order_count: number;
  paid_sales: number;
  pending_payment_count: number;
  orders_by_status: Record<string, number>;
  active_products: number;
  inventory_units: number;
  low_stock_products: number;
  out_of_stock_products: number;
  sales_by_day: SalesDay[];
  top_products: TopProduct[];
};

type AdminData = {
  products: AmarPatherProduct[];
  orders: AdminOrder[];
  hasMoreOrders: boolean;
  settings: AmarPatherSettings;
  summary: AdminSummary;
};

type AdminTab = "overview" | "products" | "orders" | "payments" | "settings";
type StockFilter = "all" | "low" | "out";
type OrderStatus = AdminOrder["order_status"] | "all";
type PaymentStatus = AdminOrder["payment_status"] | "all";
type PaymentMethod = AdminOrder["payment_method"] | "all";

const money = (amount: number) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(amount);

function makeSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function statusStyle(value: string) {
  if (["paid", "complete", "shipped"].includes(value)) return "bg-[#e2f1e4] text-[#23603a]";
  if (["pending", "placed", "processing"].includes(value)) return "bg-[#fff4d8] text-[#805719]";
  if (["cancelled", "refunded"].includes(value)) return "bg-[#fbe8e4] text-[#9a4337]";
  return "bg-[#eef0eb] text-[#657265]";
}

function MetricCard({
  label,
  value,
  helper,
  Icon,
  tint,
}: {
  label: string;
  value: string;
  helper: string;
  Icon: LucideIcon;
  tint: string;
}) {
  return (
    <article className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-[0_8px_24px_rgba(27,51,37,.035)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.12em] text-[#778278]">{label}</p>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#23372b]">{value}</p>
          <p className="mt-1 text-xs text-[#879287]">{helper}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tint}`}><Icon size={19} /></span>
      </div>
    </article>
  );
}

const tabs: { id: AdminTab; label: string; Icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", Icon: LayoutDashboard },
  { id: "products", label: "Products & stock", Icon: Boxes },
  { id: "orders", label: "Orders", Icon: ClipboardList },
  { id: "payments", label: "Payments", Icon: CreditCard },
  { id: "settings", label: "Store settings", Icon: Settings2 },
];

export function AmarPatherAdmin() {
  const supabase = createSupabaseBrowserClient();
  const [data, setData] = useState<AdminData | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [editing, setEditing] = useState<AmarPatherProduct | null>(null);
  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [newProductKey, setNewProductKey] = useState(0);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imagePreviewFailed, setImagePreviewFailed] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "live" | "hidden">("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus>("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<PaymentStatus>("all");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<PaymentMethod>("all");
  const [upiId, setUpiId] = useState("");
  const [supportPhone, setSupportPhone] = useState("");

  const authorizedFetch = useCallback(async (url: string, init?: RequestInit, timeoutMs = 30_000) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) throw new Error("Sign in with an Amar Pather admin account to continue.");
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${sessionData.session.access_token}`);
    if (init?.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, headers, signal: controller.signal });
    } catch (fetchError) {
      if (controller.signal.aborted) {
        throw new Error("The request timed out. The save may have completed; refresh the product list before retrying.");
      }
      throw fetchError;
    } finally {
      window.clearTimeout(timeout);
    }
  }, [supabase]);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const response = await authorizedFetch("/api/amar-pather/admin");
      const result = await response.json() as AdminData & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load store data.");
      setData(result);
      setUpiId(result.settings.upi_id);
      setSupportPhone(result.settings.support_phone);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load store data.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [authorizedFetch]);

  useEffect(() => { void load(); }, [load]);

  const categories = useMemo(
    () => Array.from(new Set((data?.products ?? []).map((product) => product.category))).sort(),
    [data?.products],
  );
  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    return (data?.products ?? []).filter((product) => {
      const matchesSearch = !query || `${product.name} ${product.slug} ${product.category}`.toLowerCase().includes(query);
      const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
      const matchesStock = stockFilter === "all"
        || (stockFilter === "low" && product.stock_quantity > 0 && product.stock_quantity <= 5)
        || (stockFilter === "out" && product.stock_quantity === 0);
      const matchesVisibility = visibilityFilter === "all"
        || (visibilityFilter === "live" && product.is_active)
        || (visibilityFilter === "hidden" && !product.is_active);
      return matchesSearch && matchesCategory && matchesStock && matchesVisibility;
    });
  }, [categoryFilter, data?.products, productSearch, stockFilter, visibilityFilter]);

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    return (data?.orders ?? []).filter((order) => {
      const matchesSearch = !query || [
        order.order_number,
        order.customer_name,
        order.customer_email,
        order.customer_phone,
        order.delivery_district,
      ].some((value) => value?.toLowerCase().includes(query));
      const matchesOrderStatus = activeTab !== "orders" || orderStatusFilter === "all" || order.order_status === orderStatusFilter;
      const matchesPaymentStatus = paymentStatusFilter === "all" || order.payment_status === paymentStatusFilter;
      const matchesPaymentMethod = paymentMethodFilter === "all" || order.payment_method === paymentMethodFilter;
      return matchesSearch && matchesOrderStatus && matchesPaymentStatus && matchesPaymentMethod;
    });
  }, [activeTab, data?.orders, orderSearch, orderStatusFilter, paymentMethodFilter, paymentStatusFilter]);

  const visiblePayments = filteredOrders;

  async function submitAction(payload: Record<string, unknown>, refresh = true) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await authorizedFetch("/api/amar-pather/admin", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string; message?: string; product?: AmarPatherProduct };
      if (!response.ok) throw new Error(result.error ?? "The change could not be saved.");
      setNotice(result.message ?? "Saved.");
      if (refresh) await load();
      return result;
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The change could not be saved.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function uploadProductImage(file: File) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const uploadData = new FormData();
      uploadData.append("image", file);
      const response = await authorizedFetch("/api/amar-pather/admin", {
        method: "POST",
        body: uploadData,
      }, 60_000);
      const result = await response.json() as { error?: string; imageUrl?: string };
      if (!response.ok || !result.imageUrl) throw new Error(result.error ?? "The product image could not be uploaded.");
      setImagePreviewUrl(result.imageUrl);
      setImagePreviewFailed(false);
      setNotice("Image uploaded. Save the product to apply it.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The product image could not be uploaded.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const saved = await submitAction({
      action: "save_product",
      id: editing?.id,
      name: String(form.get("name") ?? "").trim(),
      slug: String(form.get("slug") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      category: String(form.get("category") ?? "").trim(),
      price: Number(form.get("price")),
      compareAtPrice: String(form.get("compareAtPrice") ?? ""),
      stockQuantity: Number(form.get("stockQuantity")),
      imageUrl: imagePreviewUrl ?? "",
      isActive: form.get("isActive") === "on",
      isFeatured: form.get("isFeatured") === "on",
    }, false);
    if (saved) {
      const product = saved.product;
      if (product) {
        setData((current) => current ? {
          ...current,
          products: current.products.some((item) => item.id === product.id)
            ? current.products.map((item) => item.id === product.id ? product : item)
            : [product, ...current.products],
        } : current);
      }
      setEditing(null);
      setShowNewProductForm(false);
      setImagePreviewUrl(null);
      setImagePreviewFailed(false);
      formElement.reset();
      void load(false);
    }
  }

  async function deleteProduct(product: AmarPatherProduct) {
    if (!window.confirm(`Permanently delete "${product.name}"? Existing order history will be retained.`)) return;
    const deleted = await submitAction({ action: "delete_product", id: product.id }, false);
    if (deleted) {
      setData((current) => current ? {
        ...current,
        products: current.products.filter((item) => item.id !== product.id),
      } : current);
      void load(false);
    }
  }

  async function saveOrder(event: FormEvent<HTMLFormElement>, order: AdminOrder) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await submitAction({
      action: "update_order",
      orderId: order.id,
      orderStatus: String(form.get("orderStatus")),
      paymentStatus: String(form.get("paymentStatus")),
    });
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitAction({ action: "update_settings", upiId, supportPhone });
  }

  async function loadMoreOrders() {
    if (!data?.hasMoreOrders || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const response = await authorizedFetch(`/api/amar-pather/admin?offset=${data.orders.length}`);
      const result = await response.json() as { error?: string; orders?: AdminOrder[]; hasMoreOrders?: boolean };
      const olderOrders = result.orders;
      if (!response.ok || !olderOrders) throw new Error(result.error ?? "Could not load older orders.");
      setData((current) => current ? {
        ...current,
        orders: [...current.orders, ...olderOrders],
        hasMoreOrders: Boolean(result.hasMoreOrders),
      } : current);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load older orders.");
    } finally {
      setLoadingMore(false);
    }
  }

  function exportOrders(orders: AdminOrder[]) {
    const columns = ["Order", "Date", "Customer", "Email", "Phone", "District", "Products", "Total INR", "Payment method", "Payment status", "Order status"];
    const cell = (value: unknown) => {
      const text = String(value ?? "");
      const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = orders.map((order) => [
      order.order_number,
      formatDate(order.created_at),
      order.customer_name,
      order.customer_email,
      order.customer_phone,
      order.delivery_district,
      (order.items ?? []).map((item) => `${item.quantity} x ${item.product_name}`).join("; "),
      Number(order.total_amount).toFixed(2),
      order.payment_method,
      order.payment_status,
      order.order_status,
    ]);
    const file = new Blob([[columns, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "amar-pather-orders.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function renderOrder(order: AdminOrder) {
    return (
      <article key={order.id} className="overflow-hidden rounded-2xl border border-[#244a37]/10 bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#244a37]/10 bg-[#fbfcf9] p-5 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[#24352b]">{order.order_number}</h3>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${statusStyle(order.order_status)}`}>{order.order_status}</span>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${statusStyle(order.payment_status)}`}>{order.payment_status}</span>
            </div>
            <p className="mt-1.5 text-xs text-[#879287]">Placed {formatDate(order.created_at)} · Legacy payment: {order.payment_method === "upi" ? "UPI transfer" : "Cash on delivery"}</p>
          </div>
          <div className="sm:text-right"><p className="text-xl font-extrabold text-[#24352b]">{money(Number(order.total_amount))}</p><p className="text-xs text-[#879287]">{(order.items ?? []).reduce((total, item) => total + item.quantity, 0)} items</p></div>
        </div>
        <div className="grid gap-5 p-5 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.12em] text-[#879287]">Customer</p>
            <p className="mt-2 font-bold text-[#314638]">{order.customer_name || "Customer"}</p>
            <p className="mt-1 text-sm text-[#69776c]">{order.customer_phone || "No phone"}{order.customer_email ? ` · ${order.customer_email}` : ""}</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-[.12em] text-[#879287]">Delivery address</p>
            <p className="mt-2 text-sm leading-6 text-[#69776c]">{order.delivery_address || "No address"}, {order.delivery_district || "District unavailable"} {order.delivery_postal_code || ""}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.12em] text-[#879287]">Order items</p>
            <ul className="mt-2 space-y-2">
              {(order.items ?? []).map((item) => (
                <li key={item.id} className="flex justify-between gap-4 text-sm">
                  <span className="text-[#526458]">{item.quantity} × {item.product_name}</span>
                  <span className="shrink-0 font-semibold text-[#314638]">{money(Number(item.line_total))}</span>
                </li>
              ))}
            </ul>
            {order.payment_reference && (
              <p className="mt-4 rounded-lg bg-[#f7f5ef] px-3 py-2 text-xs text-[#69776c]">
                UPI reference: <strong className="text-[#314638]">{order.payment_reference}</strong>
              </p>
            )}
          </div>
        </div>
        <form onSubmit={(event) => void saveOrder(event, order)} className="flex flex-wrap items-end gap-3 border-t border-[#244a37]/10 bg-[#fbfcf9] p-4">
          <label className="text-[11px] font-bold uppercase tracking-wide text-[#69776c]">Fulfilment
            <select name="orderStatus" defaultValue={order.order_status} disabled={order.order_status === "cancelled"} className="mt-1.5 block rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal disabled:bg-[#f1eee8]">
              <option value="placed">Placed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="complete">Complete</option><option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wide text-[#69776c]">Payment
            <select name="paymentStatus" defaultValue={order.payment_status} className="mt-1.5 block rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal">
              <option value="pending">Pending</option><option value="paid">Verified / paid</option><option value="refunded">Refunded</option>
            </select>
          </label>
          <button disabled={busy || loading} className="inline-flex items-center gap-2 rounded-lg bg-[#244b38] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#183b2c] disabled:opacity-50">
            {busy ? <LoaderCircle className="animate-spin" size={15} /> : <Save size={15} />} Save update
          </button>
          {order.order_status === "cancelled" && <span className="text-xs text-[#9a4337]">Cancelled orders cannot be reopened.</span>}
        </form>
      </article>
    );
  }

  function renderProductEditor() {
    return (
      <form
        key={editing?.id ?? `new-product-${newProductKey}`}
        onSubmit={saveProduct}
        className={`h-fit space-y-4 rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm ${editing ? "mt-2" : "2xl:sticky 2xl:top-5"}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[.14em] text-[#a2622f]">{editing ? "Update listing" : "New listing"}</p><h3 className="mt-1 text-lg font-extrabold text-[#314638]">{editing ? editing.name : "Add a product"}</h3></div>
          {editing && <button type="button" onClick={() => { setEditing(null); setImagePreviewUrl(null); setImagePreviewFailed(false); }} aria-label="Stop editing" className="rounded-full p-2 text-[#778278] hover:bg-[#f1f3ee]"><X size={17} /></button>}
        </div>
        <label className="block text-xs font-bold text-[#69776c]">Product name
          <input required name="name" maxLength={120} defaultValue={editing?.name ?? ""} onChange={(event) => {
            const slugInput = event.currentTarget.form?.elements.namedItem("slug");
            if (slugInput instanceof HTMLInputElement && !editing) slugInput.value = makeSlug(event.currentTarget.value);
          }} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
        </label>
        <label className="block text-xs font-bold text-[#69776c]">URL slug
          <input required name="slug" maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={editing?.slug ?? ""} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
        </label>
        <label className="block text-xs font-bold text-[#69776c]">Description
          <textarea name="description" rows={3} maxLength={1000} defaultValue={editing?.description ?? ""} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-bold text-[#69776c]">Category
            <input required list="amar-product-categories" name="category" maxLength={60} defaultValue={editing?.category ?? ""} placeholder="Handloom" className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
            <datalist id="amar-product-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist>
          </label>
          <label className="block text-xs font-bold text-[#69776c]">Price (₹)
            <input required type="number" name="price" min="1" step="0.01" defaultValue={editing?.price ?? ""} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
          </label>
          <label className="block text-xs font-bold text-[#69776c]">Previous price (₹)
            <input type="number" name="compareAtPrice" min="0" step="0.01" defaultValue={editing?.compare_at_price ?? ""} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
          </label>
          <label className="block text-xs font-bold text-[#69776c]">Stock
            <input required type="number" name="stockQuantity" min="0" step="1" defaultValue={editing?.stock_quantity ?? 0} className="mt-1.5 w-full rounded-xl border border-[#244a37]/15 px-3 py-2.5 text-sm font-normal text-[#314638]" />
          </label>
        </div>
        <input type="hidden" name="imageUrl" value={imagePreviewUrl ?? ""} readOnly />
        <div>
          <label className="block text-xs font-bold text-[#69776c]" htmlFor="amar-product-image">Product image</label>
          <div className="mt-1.5 flex items-center gap-3">
            <div className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#e9efe6] text-[#527253]">
              {imagePreviewUrl ? <Image src={imagePreviewUrl} alt="Product image preview" fill unoptimized sizes="80px" onError={() => setImagePreviewFailed(true)} className="object-cover" /> : <Boxes size={26} />}
            </div>
            <div className="min-w-0 flex-1">
              <input
                id="amar-product-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy || loading || !supabase}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void uploadProductImage(file);
                }}
                className="block w-full text-xs font-normal text-[#526458] file:mr-3 file:rounded-lg file:border-0 file:bg-[#e9efe6] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#31553f]"
              />
              <p className="mt-1.5 text-[11px] font-normal text-[#879287]">JPEG, PNG, or WebP · maximum 8 MB</p>
            </div>
          </div>
        </div>
        {imagePreviewFailed && !editing?.image_url?.includes("drive.google.com/") && (
          <p role="status" className="rounded-lg bg-[#fff4d8] px-3 py-2 text-xs font-medium text-[#805719]">
            This image could not be loaded publicly. Choose another image or confirm the product image bucket is public.
          </p>
        )}
        {editing?.image_url?.includes("drive.google.com/") && (
          <p role="status" className="rounded-lg bg-[#fff4d8] px-3 py-2 text-xs font-medium text-[#805719]">
            This Google Drive preview requires sign-in, so shoppers cannot see it. Upload the image file here to replace it.
          </p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-[#526458]">
          <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={editing?.is_active ?? true} />Visible in store</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={editing?.is_featured ?? false} />Featured item</label>
        </div>
        <button disabled={busy || loading || !supabase} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#244b38] px-4 py-3 text-sm font-bold text-white hover:bg-[#183b2c] disabled:opacity-50">
          {busy ? <LoaderCircle className="animate-spin" size={16} /> : editing ? <Save size={16} /> : <PackagePlus size={16} />}
          {editing ? "Save product" : "Create product"}
        </button>
      </form>
    );
  }

  return (
    <div className="mt-8">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#1f4935] p-5 text-white shadow-[0_18px_40px_rgba(31,73,53,.16)] sm:flex-row sm:items-center sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#e2c47c]">Store workspace</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Welcome to the shop floor.</h2>
          <p className="mt-2 text-sm text-white/65">Keep Assam’s makers moving, one order at a time.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/amar-pather" target="_blank" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2.5 text-sm font-bold hover:bg-white/10">
            <Store size={16} /> View storefront <ExternalLink size={13} />
          </Link>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-full bg-[#e6c77e] px-4 py-2.5 text-sm font-bold text-[#23372b] hover:bg-[#f2d998] disabled:opacity-60">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {(error || notice) && (
        <div role={error ? "alert" : "status"} className={`mt-5 flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${error ? "bg-[#fff1e9] text-[#824728]" : "bg-[#e6f1e4] text-[#31553f]"}`}>
          {error ? <CircleAlert size={18} className="mt-0.5 shrink-0" /> : <Check size={18} className="mt-0.5 shrink-0" />}
          <div className="flex-1">{error || notice}{error.includes("Sign in") && <span className="ml-1"><Link href="/login" className="font-bold underline">Go to sign in</Link></span>}</div>
          {!loading && <button type="button" onClick={() => void load()} className="font-bold underline">Retry</button>}
        </div>
      )}
      {!supabase && <p className="mt-5 rounded-xl bg-[#fff9e9] px-4 py-3 text-sm text-[#624a1f]">Configure Supabase to enable store administration.</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-[#244a37]/10 bg-white p-3 shadow-sm lg:sticky lg:top-5">
          <p className="px-3 pb-2 pt-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#9aa398]">Manage store</p>
          <nav aria-label="Amar Pather admin sections" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {tabs.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${activeTab === id ? "bg-[#e9efe6] text-[#244b38]" : "text-[#6c796d] hover:bg-[#f7f8f5] hover:text-[#244b38]"}`}
              >
                <Icon size={17} className="shrink-0" />
                <span>{label}</span>
                {id === "payments" && data?.summary.pending_payment_count ? (
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#f4d791] px-1 text-[10px] text-[#4f4225]">{data.summary.pending_payment_count}</span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="mt-3 hidden rounded-xl bg-[#f7f5ef] p-3 lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#879287]">Account scope</p>
            <p className="mt-1 text-xs font-bold text-[#314638]">Amar Pather · Assam</p>
          </div>
        </aside>

        <div className="min-w-0">
          {loading && !data ? (
            <div className="grid min-h-72 place-content-center rounded-2xl border border-[#244a37]/10 bg-white text-center">
              <LoaderCircle className="mx-auto animate-spin text-[#31553f]" size={28} />
              <p className="mt-3 text-sm text-[#778278]">Loading your store workspace…</p>
            </div>
          ) : !data ? (
            <div className="rounded-2xl border border-dashed border-[#244a37]/20 bg-white px-6 py-12 text-center">
              <CircleAlert className="mx-auto text-[#ad7540]" size={30} />
              <p className="mt-3 font-bold text-[#314638]">Store data is unavailable</p>
              <p className="mt-1 text-sm text-[#778278]">Check your admin access and database setup, then retry.</p>
              <button type="button" onClick={() => void load()} className="mt-4 rounded-full bg-[#244b38] px-5 py-2.5 text-sm font-bold text-white">Try again</button>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <section aria-labelledby="admin-overview-title" className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#a2622f]">At a glance</p><h2 id="admin-overview-title" className="mt-1 text-2xl font-extrabold text-[#24352b]">Store overview</h2></div>
                    <p className="text-xs text-[#879287]">Sales figures include paid, non-cancelled orders.</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                    <MetricCard label="Paid sales" value={money(Number(data.summary.paid_sales))} helper={`${data.summary.paid_order_count} paid orders`} Icon={CircleDollarSign} tint="bg-[#e6f1e4] text-[#31553f]" />
                    <MetricCard label="All orders" value={String(data.summary.order_count)} helper={`${data.summary.pending_payment_count} payments to review`} Icon={ShoppingBag} tint="bg-[#fff4d8] text-[#805719]" />
                    <MetricCard label="Live products" value={String(data.summary.active_products)} helper={`${data.summary.inventory_units} units in stock`} Icon={Boxes} tint="bg-[#e9edf7] text-[#4b5c8d]" />
                    <MetricCard label="Stock alerts" value={String(data.summary.low_stock_products + data.summary.out_of_stock_products)} helper={`${data.summary.out_of_stock_products} sold out · ${data.summary.low_stock_products} running low`} Icon={AlertTriangle} tint="bg-[#fbe8e4] text-[#9a4337]" />
                  </div>

                  <div className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
                    <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div><h3 className="font-extrabold text-[#314638]">Paid sales · last 30 days</h3><p className="mt-1 text-xs text-[#879287]">Daily sales value, excluding cancelled orders.</p></div>
                        <span className="rounded-full bg-[#e6f1e4] px-3 py-1 text-xs font-bold text-[#31553f]"><TrendingUp size={13} className="mr-1 inline" />30 days</span>
                      </div>
                      <div className="mt-6 flex h-40 items-end gap-1 border-b border-[#244a37]/10 pb-1">
                        {data.summary.sales_by_day.map((day) => {
                          const peak = Math.max(1, ...data.summary.sales_by_day.map((item) => Number(item.sales)));
                          const height = Number(day.sales) > 0 ? Math.max(6, Number(day.sales) / peak * 100) : 2;
                          return <div key={day.date} title={`${day.date}: ${money(Number(day.sales))}`} className="min-w-0 flex-1 rounded-t-sm bg-[#6f9a72] transition hover:bg-[#244b38]" style={{ height: `${height}%` }} />;
                        })}
                      </div>
                      <div className="mt-2 flex justify-between text-[10px] text-[#9aa398]"><span>{data.summary.sales_by_day[0]?.date ?? "30 days ago"}</span><span>Today</span></div>
                    </section>
                    <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3"><div><h3 className="font-extrabold text-[#314638]">Best sellers</h3><p className="mt-1 text-xs text-[#879287]">Paid orders · all time</p></div><BarChart3 size={19} className="text-[#7b927b]" /></div>
                      {data.summary.top_products.length ? (
                        <ol className="mt-4 space-y-4">
                          {data.summary.top_products.map((item, index) => {
                            const highest = Math.max(1, ...data.summary.top_products.map((product) => Number(product.quantity)));
                            return (
                              <li key={item.name}>
                                <div className="flex justify-between gap-3 text-sm"><span className="truncate font-semibold text-[#526458]"><span className="mr-2 text-xs text-[#a2aaa0]">0{index + 1}</span>{item.name}</span><span className="shrink-0 font-bold text-[#314638]">{item.quantity} sold</span></div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eff2eb]"><div className="h-full rounded-full bg-[#739875]" style={{ width: `${Number(item.quantity) / highest * 100}%` }} /></div>
                              </li>
                            );
                          })}
                        </ol>
                      ) : <p className="mt-5 rounded-xl bg-[#f7f5ef] p-4 text-sm text-[#778278]">Product rankings appear when orders are paid.</p>}
                    </section>
                  </div>

                  <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
                    <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div><h3 className="font-extrabold text-[#314638]">Inventory watch</h3><p className="mt-1 text-xs text-[#879287]">Products with five units or fewer.</p></div>
                        <button type="button" onClick={() => { setStockFilter("low"); setVisibilityFilter("live"); setActiveTab("products"); }} className="text-xs font-bold text-[#31553f] hover:underline">Manage stock <ArrowRight size={13} className="ml-1 inline" /></button>
                      </div>
                      <div className="mt-4 space-y-3">
                        {data.products.filter((product) => product.is_active && product.stock_quantity <= 5).slice(0, 5).map((product) => (
                          <div key={product.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#fbf8f0] px-3 py-2.5">
                            <span className="truncate text-sm font-semibold text-[#526458]">{product.name}</span>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${product.stock_quantity === 0 ? "bg-[#fbe8e4] text-[#9a4337]" : "bg-[#fff0cf] text-[#805719]"}`}>{product.stock_quantity === 0 ? "Sold out" : `${product.stock_quantity} left`}</span>
                          </div>
                        ))}
                        {!data.products.some((product) => product.is_active && product.stock_quantity <= 5) && <p className="rounded-xl bg-[#eaf2e8] p-4 text-sm text-[#527253]">All live products have healthy stock.</p>}
                      </div>
                    </section>
                    <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3"><div><h3 className="font-extrabold text-[#314638]">Order pipeline</h3><p className="mt-1 text-xs text-[#879287]">Track the latest fulfilment stages.</p></div><ClipboardList size={18} className="text-[#7b927b]" /></div>
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {(["placed", "processing", "shipped", "complete", "cancelled"] as const).map((status) => (
                          <button key={status} type="button" onClick={() => { setOrderStatusFilter(status); setActiveTab("orders"); }} className="rounded-xl border border-[#244a37]/10 p-3 text-left hover:bg-[#f8faf6]">
                            <span className="block text-lg font-extrabold text-[#314638]">{data.summary.orders_by_status[status] ?? 0}</span><span className="text-xs capitalize text-[#778278]">{status}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>

                  <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="font-extrabold text-[#314638]">Recent orders</h3><p className="mt-1 text-xs text-[#879287]">Latest orders from the store.</p></div><button type="button" onClick={() => setActiveTab("orders")} className="text-xs font-bold text-[#31553f] hover:underline">View all <ArrowRight size={13} className="ml-1 inline" /></button></div>
                    <div className="space-y-2">
                      {data.orders.slice(0, 5).map((order) => (
                        <button key={order.id} type="button" onClick={() => { setOrderSearch(order.order_number); setActiveTab("orders"); }} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-[#f8faf6]">
                          <span><span className="block text-sm font-bold text-[#314638]">{order.order_number} · {order.customer_name || "Customer"}</span><span className="mt-1 block text-xs text-[#879287]">{formatDate(order.created_at)}</span></span>
                          <span className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${statusStyle(order.order_status)}`}>{order.order_status}</span><strong className="text-sm text-[#314638]">{money(Number(order.total_amount))}</strong></span>
                        </button>
                      ))}
                      {!data.orders.length && <p className="rounded-xl bg-[#f7f5ef] p-4 text-sm text-[#778278]">Your first order will appear here.</p>}
                    </div>
                  </section>
                </section>
              )}

              {activeTab === "products" && (
                <section className="space-y-5" aria-labelledby="products-title">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#a2622f]">Catalog & stock</p><h2 id="products-title" className="mt-1 text-2xl font-extrabold text-[#24352b]">Products & inventory</h2><p className="mt-1 text-sm text-[#778278]">Create listings, organize categories, update stock, and hide products without deleting their history.</p></div>
                    <button type="button" onClick={() => { setEditing(null); setShowNewProductForm(true); setImagePreviewUrl(null); setImagePreviewFailed(false); setNewProductKey((key) => key + 1); }} className="inline-flex items-center gap-2 rounded-full bg-[#244b38] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#183b2c]"><Plus size={16} /> New product</button>
                  </div>
                  {showNewProductForm && <div className="mb-5">{renderProductEditor()}</div>}
                  <div className="grid gap-5">
                    <section className="rounded-2xl border border-[#244a37]/10 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div><h3 className="font-extrabold text-[#314638]">Catalog</h3><p className="mt-1 text-xs text-[#879287]">{filteredProducts.length} of {data.products.length} products shown</p></div>
                        <div className="relative min-w-52 flex-1 sm:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a094]" /><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search products…" className="w-full rounded-xl border border-[#244a37]/15 py-2.5 pl-9 pr-3 text-sm" /></div>
                      </div>
                      <div className="mt-4 grid gap-2 sm:grid-cols-3">
                        <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Category
                          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                            <option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}
                          </select>
                        </label>
                        <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Stock status
                          <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value as StockFilter)} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                            <option value="all">Any stock</option><option value="low">Low (1–5)</option><option value="out">Out of stock</option>
                          </select>
                        </label>
                        <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Visibility
                          <select value={visibilityFilter} onChange={(event) => setVisibilityFilter(event.target.value as "all" | "live" | "hidden")} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                            <option value="all">All listings</option><option value="live">Live</option><option value="hidden">Hidden only</option>
                          </select>
                        </label>
                      </div>
                      <div className="mt-4 divide-y divide-[#244a37]/10">
                        {filteredProducts.map((product) => (
                          <div key={product.id} className="py-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#e9efe6] text-[#527253]">
                                {product.image_url ? <Image src={product.image_url} alt="" fill unoptimized sizes="56px" className="object-cover" /> : <Boxes size={22} />}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-bold text-[#314638]">{product.name}</p><span className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${product.is_active ? "bg-[#e2f1e4] text-[#23603a]" : "bg-[#eef0eb] text-[#657265]"}`}>{product.is_active ? "LIVE" : "HIDDEN"}</span></div>
                                <p className="mt-1 text-xs text-[#879287]">{product.category} · {money(Number(product.price))} · {product.stock_quantity} units</p>
                              </div>
                              <span className={`rounded-full px-3 py-1 text-xs font-bold ${product.stock_quantity === 0 ? "bg-[#fbe8e4] text-[#9a4337]" : product.stock_quantity <= 5 ? "bg-[#fff4d8] text-[#805719]" : "bg-[#eef2eb] text-[#526458]"}`}>{product.stock_quantity === 0 ? "Sold out" : product.stock_quantity <= 5 ? "Low stock" : "In stock"}</span>
                              <div className="flex items-center gap-2">
                                <button type="button" onClick={() => { setEditing(product); setShowNewProductForm(false); setImagePreviewUrl(product.image_url); setImagePreviewFailed(false); }} className="inline-flex items-center gap-1.5 rounded-lg border border-[#244a37]/15 px-3 py-2 text-xs font-bold text-[#31553f] hover:bg-[#f7f8f5]"><Pencil size={13} /> Edit</button>
                                <button type="button" onClick={() => void deleteProduct(product)} disabled={busy || loading} className="inline-flex items-center gap-1.5 rounded-lg border border-[#9a4337]/20 px-3 py-2 text-xs font-bold text-[#9a4337] hover:bg-[#fbe8e4] disabled:opacity-50"><Trash2 size={13} /> Delete</button>
                              </div>
                            </div>
                            {editing?.id === product.id && renderProductEditor()}
                          </div>
                        ))}
                        {!filteredProducts.length && <p className="py-10 text-center text-sm text-[#778278]">No products match these filters.</p>}
                      </div>
                    </section>

                  </div>
                </section>
              )}

              {(activeTab === "orders" || activeTab === "payments") && (
                <section className="space-y-5" aria-labelledby="orders-title">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#a2622f]">{activeTab === "payments" ? "Payment desk" : "Fulfilment desk"}</p><h2 id="orders-title" className="mt-1 text-2xl font-extrabold text-[#24352b]">{activeTab === "payments" ? "Payments & refunds" : "Customer orders"}</h2><p className="mt-1 text-sm text-[#778278]">{activeTab === "payments" ? "Review UPI references and record payment or refund status." : "Search customers, confirm orders, and move deliveries through each stage."}</p></div>
                    <button type="button" onClick={() => exportOrders(activeTab === "payments" ? visiblePayments : filteredOrders)} disabled={!filteredOrders.length} className="inline-flex items-center gap-2 rounded-full border border-[#244a37]/15 bg-white px-4 py-2.5 text-sm font-bold text-[#31553f] hover:bg-[#f7f8f5] disabled:opacity-50"><ArrowDownToLine size={16} /> Export CSV</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <MetricCard label="Awaiting payment" value={String(data.summary.pending_payment_count)} helper="Pending and not cancelled" Icon={CreditCard} tint="bg-[#fff4d8] text-[#805719]" />
                    <MetricCard label="Paid orders" value={String(data.summary.paid_order_count)} helper={money(Number(data.summary.paid_sales)) + " captured sales"} Icon={BadgeCheck} tint="bg-[#e6f1e4] text-[#31553f]" />
                    <MetricCard label="Orders on file" value={String(data.summary.order_count)} helper="All fulfilment states" Icon={ClipboardList} tint="bg-[#e9edf7] text-[#4b5c8d]" />
                  </div>
                  <div className="grid gap-3 rounded-2xl border border-[#244a37]/10 bg-white p-4 sm:grid-cols-[minmax(200px,1fr)_repeat(3,minmax(130px,.4fr))]">
                    <label className="relative block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a094]" /><input value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search order, customer, phone…" className="w-full rounded-xl border border-[#244a37]/15 py-2.5 pl-9 pr-3 text-sm" /></label>
                    {activeTab === "orders" && <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Order status
                      <select value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value as OrderStatus)} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                        <option value="all">All statuses</option><option value="placed">Placed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="complete">Complete</option><option value="cancelled">Cancelled</option>
                      </select>
                    </label>}
                    <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Payment status
                      <select value={paymentStatusFilter} onChange={(event) => setPaymentStatusFilter(event.target.value as PaymentStatus)} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                        <option value="all">All payments</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="refunded">Refunded</option>
                      </select>
                    </label>
                    <label className="text-[10px] font-bold uppercase tracking-wide text-[#879287]">Legacy payment method
                      <select value={paymentMethodFilter} onChange={(event) => setPaymentMethodFilter(event.target.value as PaymentMethod)} className="mt-1 block w-full rounded-lg border border-[#244a37]/15 bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[#314638]">
                        <option value="all">All historical methods</option><option value="cash_on_delivery">Cash on delivery (legacy)</option><option value="upi">UPI transfer (legacy)</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[#879287]">
                    <span>{activeTab === "payments" ? visiblePayments.length : filteredOrders.length} records shown</span>
                    <span>Showing {data.orders.length} loaded orders{data.hasMoreOrders ? " · more available" : ""}</span>
                  </div>
                  <div className="space-y-4">
                    {(activeTab === "payments" ? visiblePayments : filteredOrders).map(renderOrder)}
                    {!filteredOrders.length && <div className="rounded-2xl border border-dashed border-[#244a37]/20 bg-white p-10 text-center"><CreditCard className="mx-auto text-[#8d9b8d]" size={28} /><p className="mt-3 font-bold text-[#314638]">No matching orders</p><p className="mt-1 text-sm text-[#778278]">Clear a filter or wait for a new order.</p></div>}
                    {data.hasMoreOrders && <button type="button" onClick={() => void loadMoreOrders()} disabled={loadingMore} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#244a37]/15 bg-white px-4 py-3 text-sm font-bold text-[#31553f] hover:bg-[#f7f8f5] disabled:opacity-50">{loadingMore ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}Load older orders</button>}
                  </div>
                </section>
              )}

              {activeTab === "settings" && (
                <section className="space-y-5" aria-labelledby="settings-title">
                  <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#a2622f]">Store configuration</p><h2 id="settings-title" className="mt-1 text-2xl font-extrabold text-[#24352b]">Payment & contact settings</h2><p className="mt-1 text-sm text-[#778278]">SBI Pay will be the only payment method for new orders.</p></div>
                  <form onSubmit={saveSettings} className="max-w-3xl space-y-5 rounded-2xl border border-[#244a37]/10 bg-white p-6 shadow-sm">
                    <div className="rounded-xl border border-[#e4d7b4] bg-[#fff9e9] p-4">
                      <p className="flex items-center gap-2 text-sm font-bold text-[#624a1f]"><CircleAlert size={16} /> Checkout is temporarily disabled</p>
                      <p className="mt-1 text-sm leading-6 text-[#806b44]">SBI Pay integration is pending. Cash on delivery and manual UPI are not accepted for new orders; existing payment details are retained for historical orders.</p>
                    </div>
                    <label className="block text-sm font-bold text-[#526458]">Legacy UPI ID (historical orders only)
                      <input value={upiId} onChange={(event) => setUpiId(event.target.value)} maxLength={100} placeholder="yourstore@upi" className="mt-2 w-full rounded-xl border border-[#244a37]/15 px-4 py-3 font-normal text-[#314638]" />
                      <span className="mt-1.5 block text-xs font-normal text-[#879287]">This legacy value is not offered as a payment method at checkout.</span>
                    </label>
                    <label className="block text-sm font-bold text-[#526458]">Customer support phone
                      <input value={supportPhone} onChange={(event) => setSupportPhone(event.target.value)} maxLength={30} placeholder="+91…" className="mt-2 w-full rounded-xl border border-[#244a37]/15 px-4 py-3 font-normal text-[#314638]" />
                      <span className="mt-1.5 block text-xs font-normal text-[#879287]">Shown to shoppers for questions while checkout is unavailable.</span>
                    </label>
                    <button disabled={busy || loading || !supabase} className="inline-flex items-center gap-2 rounded-full bg-[#244b38] px-5 py-3 text-sm font-bold text-white hover:bg-[#183b2c] disabled:opacity-50">
                      {busy ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />} Save store settings
                    </button>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
  LoaderCircle,
  Minus,
  Package,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { createBill } from "../api/bills.js";
import { getCategories, getProducts } from "../api/products.js";
import ReceiptModal from "../components/ReceiptModal.jsx";
import { useCartStore } from "../contexts/cartStore.js";
import { formatCurrency, roundCurrency } from "../utils/currency.js";

function POS() {
  const searchInputRef = useRef(null);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [taxPercent, setTaxPercent] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState("PAID");
  const [amountPaid, setAmountPaid] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const items = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const increaseQuantity = useCartStore((state) => state.increaseQuantity);
  const decreaseQuantity = useCartStore((state) => state.decreaseQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => {
        if (active) toast.error("Unable to load product categories");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingProducts(true);
      setLoadError("");
      try {
        const result = await getProducts({
          search: search.trim() || undefined,
          category_id: selectedCategory || undefined,
          page: 1,
          limit: 100,
        });
        if (active) setProducts(result.data);
      } catch (error) {
        if (active) {
          setLoadError(error.response?.data?.error?.message ?? "Unable to load products");
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refreshKey, search, selectedCategory]);

  const subtotal = useMemo(
    () => roundCurrency(items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)),
    [items],
  );
  const discountRate = Number(discountPercent) || 0;
  const discountAmount = roundCurrency((subtotal * Math.max(0, discountRate)) / 100);
  const taxRate = Number(taxPercent) || 0;
  const invalidDiscount = discountRate < 0 || discountRate > 100;
  const taxableAmount = Math.max(0, subtotal - Math.max(0, discountAmount));
  const taxAmount = roundCurrency((taxableAmount * Math.max(0, taxRate)) / 100);
  const total = roundCurrency(taxableAmount + taxAmount);
  const partialAmount = Number(amountPaid) || 0;
  const invalidPayment = paymentStatus === "PARTIALLY_PAID" && (partialAmount <= 0 || partialAmount >= total);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddProduct = (product) => {
    if (addItem(product)) {
      toast.success(`${product.name} added`, { duration: 1200 });
    } else {
      toast.error(`Only ${product.stock_qty} available for ${product.name}`);
    }
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter" && products[0]) {
      event.preventDefault();
      handleAddProduct(products[0]);
    }
  };

  const handleIncrease = (item) => {
    if (!increaseQuantity(item.id)) {
      toast.error(`Only ${item.stock_qty} available for ${item.name}`);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (items.length === 0 || invalidDiscount || invalidPayment || submitting) return;

    setSubmitting(true);
    try {
      const bill = await createBill({
        ...(customerName.trim() ? { customer_name: customerName.trim() } : {}),
        ...(customerPhone.trim() ? { customer_phone: customerPhone.trim() } : {}),
        discount_percent: discountRate,
        tax_percent: taxRate,
        payment_status: paymentStatus,
        ...(paymentStatus === "PARTIALLY_PAID" ? { amount_paid: partialAmount } : {}),
        items: items.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
      });

      clearCart();
      setCustomerName("");
      setCustomerPhone("");
      setDiscountPercent("0");
      setTaxPercent("0");
      setPaymentStatus("PAID");
      setAmountPaid("");
      setReceipt(bill);
      setRefreshKey((value) => value + 1);
      toast.success(`Bill ${bill.bill_number} completed`);
    } catch (error) {
      const apiError = error.response?.data?.error;
      if (apiError?.code === "INSUFFICIENT_STOCK") {
        const product = items.find((item) => item.id === apiError.product_id);
        toast.error(
          `${product?.name ?? "Product"} has only ${apiError.available} available`,
        );
        setRefreshKey((value) => value + 1);
      } else {
        toast.error(apiError?.message ?? "Unable to complete the bill");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(380px,2fr)]">
        <section className="min-w-0 space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-700">Point of sale</p>
            <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Select products</h2>
                <p className="mt-1 text-sm text-slate-600">Search inventory or choose a category to begin billing.</p>
              </div>
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200">
                {products.length} products shown
              </span>
            </div>
          </div>

          <div className="card space-y-4 p-4 sm:p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                className="input h-12 pl-12 pr-28 text-base"
                type="search"
                placeholder="Search by product name or SKU…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                autoFocus
              />
              <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500 sm:block">
                Enter adds first
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Product categories">
              <button
                type="button"
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  selectedCategory === ""
                    ? "bg-[#1017b8] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
                onClick={() => setSelectedCategory("")}
              >
                All products
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    selectedCategory === category.id
                      ? "bg-[#1017b8] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  {category.name}
                  <span className={`ml-2 text-xs ${selectedCategory === category.id ? "text-slate-300" : "text-slate-400"}`}>
                    {category.product_count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {loadingProducts ? (
            <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white/60">
              <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                <LoaderCircle className="h-5 w-5 animate-spin text-orange-600" /> Loading products…
              </div>
            </div>
          ) : loadError ? (
            <div className="grid min-h-64 place-items-center rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
              <div>
                <p className="font-semibold text-red-800">{loadError}</p>
                <button className="btn mt-4" type="button" onClick={() => setRefreshKey((value) => value + 1)}>
                  <RefreshCw className="h-4 w-4" /> Try again
                </button>
              </div>
            </div>
          ) : products.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center">
              <div>
                <Boxes className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-semibold text-slate-800">No products found</p>
                <p className="mt-1 text-sm text-slate-500">Try a different search or category.</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {products.map((product) => {
                const stock = Number(product.stock_qty);
                const lowStock = stock <= Number(product.reorder_level);
                const outOfStock = stock === 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    className="group flex min-h-44 flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => handleAddProduct(product)}
                    disabled={outOfStock}
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-orange-100 group-hover:text-orange-700">
                        <Package className="h-5 w-5" />
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        outOfStock || lowStock
                          ? "bg-red-100 text-red-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}>
                        {outOfStock ? "Out of stock" : lowStock ? `Low · ${stock} left` : `${stock} in stock`}
                      </span>
                    </div>
                    <p className="mt-4 line-clamp-2 font-bold leading-5 text-slate-900">{product.name}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono">{product.sku}</span>
                      <span>·</span>
                      <span className="truncate">{product.category_name}</span>
                    </div>
                    <p className="mt-auto pt-4 text-lg font-black text-slate-950">{formatCurrency(Number(product.unit_price))}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="xl:sticky xl:top-24">
          <form className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60" onSubmit={handleSubmit}>
            <div className="flex items-center justify-between border-b border-blue-900 bg-[#1017b8] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#ff8c1a] text-[#11145f]">
                  <ShoppingCart className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-bold">Current cart</h2>
                  <p className="text-xs text-blue-100">{itemCount} {itemCount === 1 ? "item" : "items"}</p>
                </div>
              </div>
              {items.length > 0 && (
                <button type="button" className="text-xs font-semibold text-slate-300 hover:text-white" onClick={clearCart}>
                  Clear cart
                </button>
              )}
            </div>

            <div className="max-h-[38vh] min-h-44 overflow-y-auto border-b border-slate-200 p-4">
              {items.length === 0 ? (
                <div className="grid min-h-36 place-items-center text-center">
                  <div>
                    <ReceiptText className="mx-auto h-9 w-9 text-slate-300" />
                    <p className="mt-3 font-semibold text-slate-700">Your cart is empty</p>
                    <p className="mt-1 text-xs text-slate-500">Choose a product to add it here.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div key={item.id} className="rounded-2xl border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">{item.sku}</p>
                        </div>
                        <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                          <button type="button" className="grid h-7 w-7 place-items-center rounded-lg text-slate-600 hover:bg-white" onClick={() => decreaseQuantity(item.id)} aria-label={`Decrease ${item.name} quantity`}>
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-bold text-slate-900">{item.quantity}</span>
                          <button type="button" className="grid h-7 w-7 place-items-center rounded-lg text-slate-600 hover:bg-white" onClick={() => handleIncrease(item)} aria-label={`Increase ${item.name} quantity`}>
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-slate-900">{formatCurrency(item.unit_price * item.quantity)}</p>
                          <p className="text-[11px] text-slate-500">{formatCurrency(item.unit_price)} each</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Customer name</span>
                  <input className="input" value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Optional" maxLength={100} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Phone</span>
                  <input className="input" type="tel" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="Optional" maxLength={30} />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Discount (%)</span>
                  <input className="input" type="number" min="0" max="100" step="0.01" value={discountPercent} onChange={(event) => setDiscountPercent(event.target.value)} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Tax (%)</span>
                  <input className="input" type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={(event) => setTaxPercent(event.target.value)} />
                </label>
              </div>

              {invalidDiscount && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  Discount percentage must be between 0 and 100.
                </p>
              )}

              <dl className="space-y-2 border-t border-dashed border-slate-300 pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-semibold text-slate-800">{formatCurrency(subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Discount ({Math.max(0, discountRate).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)</dt><dd className="font-semibold text-slate-800">− {formatCurrency(Math.max(0, discountAmount))}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd className="font-semibold text-slate-800">{formatCurrency(taxAmount)}</dd></div>
                <div className="flex items-end justify-between border-t border-slate-200 pt-3">
                  <dt className="text-sm font-black uppercase tracking-wide text-slate-900">Total</dt>
                  <dd className="text-2xl font-black tracking-tight text-slate-950">{formatCurrency(total)}</dd>
                </div>
              </dl>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Payment status</span>
                  <select className="input" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setAmountPaid(""); }}>
                    <option value="PAID">Paid in full</option>
                    <option value="UNPAID">Unpaid</option>
                    <option value="PARTIALLY_PAID">Partially paid</option>
                  </select>
                </label>
                {paymentStatus === "PARTIALLY_PAID" && (
                  <label className="mt-3 block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Amount received (₹)</span>
                    <input className="input" type="number" min="0.01" max={Math.max(0, total - 0.01)} step="0.01" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} required />
                    {invalidPayment && <span className="mt-1.5 block text-xs font-medium text-red-600">Enter an amount greater than zero and less than the total.</span>}
                  </label>
                )}
              </div>

              <button className="btn btn-primary h-12 w-full text-base" type="submit" disabled={items.length === 0 || invalidDiscount || invalidPayment || submitting}>
                {submitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ReceiptText className="h-5 w-5" />}
                {submitting ? "Completing bill…" : "Complete Bill"}
              </button>
            </div>
          </form>
        </aside>
      </div>

      {receipt && <ReceiptModal bill={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}

export default POS;

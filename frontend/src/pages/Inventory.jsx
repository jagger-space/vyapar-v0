import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, PackagePlus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  adjustProductStock,
  createProduct,
  deactivateProduct,
  getCategories,
  getProducts,
  updateProduct,
} from "../api/products.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import DataTable from "../components/DataTable.jsx";
import Modal from "../components/Modal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Pagination from "../components/Pagination.jsx";
import SlideOver from "../components/SlideOver.jsx";
import { useAuthStore } from "../contexts/authStore.js";
import { formatCurrency } from "../utils/currency.js";

const emptyProductForm = {
  sku: "",
  name: "",
  category_id: "",
  unit_price: "",
  cost_price: "",
  stock_qty: "0",
  reorder_level: "0",
};

function Inventory() {
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [savingProduct, setSavingProduct] = useState(false);
  const [stockProduct, setStockProduct] = useState(null);
  const [stockForm, setStockForm] = useState({ delta: "", note: "" });
  const [savingStock, setSavingStock] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => toast.error("Unable to load categories"));
  }, [reloadKey]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getProducts({
        search: debouncedSearch || undefined,
        category_id: categoryId || undefined,
        low_stock: lowStock || undefined,
        page,
        limit: 20,
      });
      setProducts(result.data);
      setMeta(result.meta);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load inventory");
    } finally {
      setLoading(false);
    }
  }, [categoryId, debouncedSearch, lowStock, page]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts, reloadKey]);

  const openCreatePanel = () => {
    setEditingProduct(null);
    setProductForm({ ...emptyProductForm, category_id: categories[0]?.id ?? "" });
    setPanelOpen(true);
  };

  const openEditPanel = (product) => {
    setEditingProduct(product);
    setProductForm({
      sku: product.sku,
      name: product.name,
      category_id: product.category_id,
      unit_price: String(product.unit_price),
      cost_price: String(product.cost_price),
      stock_qty: String(product.stock_qty),
      reorder_level: String(product.reorder_level),
    });
    setPanelOpen(true);
  };

  const updateProductField = (event) => {
    setProductForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const saveProduct = async () => {
    setSavingProduct(true);
    const payload = {
      sku: productForm.sku.trim(),
      name: productForm.name.trim(),
      category_id: productForm.category_id,
      unit_price: Number(productForm.unit_price),
      cost_price: Number(productForm.cost_price),
      reorder_level: Number(productForm.reorder_level),
    };

    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        toast.success("Product updated");
      } else {
        await createProduct({
          ...payload,
          stock_qty: Number(productForm.stock_qty),
        });
        toast.success("Product added");
      }
      setPanelOpen(false);
      setReloadKey((value) => value + 1);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to save product");
    } finally {
      setSavingProduct(false);
    }
  };

  const openStockModal = (product) => {
    setStockProduct(product);
    setStockForm({ delta: "", note: "" });
  };

  const saveStockAdjustment = async () => {
    setSavingStock(true);
    try {
      await adjustProductStock(stockProduct.id, {
        delta: Number(stockForm.delta),
        ...(stockForm.note.trim() ? { note: stockForm.note.trim() } : {}),
      });
      toast.success("Stock adjusted");
      setStockProduct(null);
      setReloadKey((value) => value + 1);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to adjust stock");
    } finally {
      setSavingStock(false);
    }
  };

  const confirmDeactivate = async () => {
    setDeactivating(true);
    try {
      await deactivateProduct(deactivateTarget.id);
      toast.success("Product deactivated");
      setDeactivateTarget(null);
      setReloadKey((value) => value + 1);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to deactivate product");
    } finally {
      setDeactivating(false);
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "sku", header: "SKU", render: (row) => <span className="font-mono text-xs font-semibold text-slate-700">{row.sku}</span> },
      { key: "name", header: "Name", render: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
      { key: "category", header: "Category", render: (row) => row.category_name },
      { key: "price", header: "Price", render: (row) => formatCurrency(Number(row.unit_price)) },
      { key: "cost", header: "Cost", render: (row) => formatCurrency(Number(row.cost_price)) },
      { key: "stock", header: "Stock", render: (row) => <span className="font-bold text-slate-900">{row.stock_qty}</span> },
      {
        key: "status",
        header: "Status",
        render: (row) => {
          const out = row.stock_qty === 0;
          const low = row.stock_qty <= row.reorder_level;
          return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${out || low ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{out ? "Out of stock" : low ? "Low stock" : "In stock"}</span>;
        },
      },
    ];

    if (isAdmin) {
      base.push({
        key: "actions",
        header: "Actions",
        headerClassName: "text-right",
        className: "text-right",
        render: (row) => (
          <div className="flex justify-end gap-1">
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={() => openEditPanel(row)} aria-label={`Edit ${row.name}`}><Edit3 className="h-4 w-4" /></button>
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-orange-50 hover:text-orange-700" onClick={() => openStockModal(row)} aria-label={`Adjust ${row.name} stock`}><SlidersHorizontal className="h-4 w-4" /></button>
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" onClick={() => setDeactivateTarget(row)} aria-label={`Deactivate ${row.name}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ),
      });
    }
    return base;
  }, [isAdmin]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Track pricing, stock levels, and reorder status."
        actions={isAdmin ? <button type="button" className="btn btn-primary" onClick={openCreatePanel}><PackagePlus className="h-4 w-4" /> Add Product</button> : null}
      />

      <section className="card space-y-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" type="search" placeholder="Search by name or SKU…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select className="input" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">
            Low stock only
            <input className="h-4 w-4 accent-orange-500" type="checkbox" checked={lowStock} onChange={(event) => { setLowStock(event.target.checked); setPage(1); }} />
          </label>
        </div>
      </section>

      <section className="card overflow-hidden p-0">
        <DataTable columns={columns} data={products} loading={loading} emptyMessage="No products match these filters." />
        <Pagination page={meta.page} limit={meta.limit} total={meta.total} onPageChange={setPage} />
      </section>

      <SlideOver
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={editingProduct ? "Edit product" : "Add product"}
        description={editingProduct ? "Update product details. Use Adjust Stock to change quantity." : "Create a product and record its opening stock."}
        footer={<><button type="button" className="btn" onClick={() => setPanelOpen(false)}>Cancel</button><button type="button" className="btn btn-primary" onClick={saveProduct} disabled={savingProduct}>{savingProduct ? "Saving…" : editingProduct ? "Save changes" : "Add product"}</button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">SKU</span><input className="input" name="sku" value={productForm.sku} onChange={updateProductField} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Name</span><input className="input" name="name" value={productForm.name} onChange={updateProductField} required /></label>
          <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-semibold text-slate-700">Category</span><select className="input" name="category_id" value={productForm.category_id} onChange={updateProductField} required><option value="" disabled>Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Unit price</span><input className="input" name="unit_price" type="number" min="0" step="0.01" value={productForm.unit_price} onChange={updateProductField} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Cost price</span><input className="input" name="cost_price" type="number" min="0" step="0.01" value={productForm.cost_price} onChange={updateProductField} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Stock quantity</span><input className="input" name="stock_qty" type="number" min="0" step="1" value={productForm.stock_qty} onChange={updateProductField} disabled={Boolean(editingProduct)} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Reorder level</span><input className="input" name="reorder_level" type="number" min="0" step="1" value={productForm.reorder_level} onChange={updateProductField} required /></label>
        </div>
      </SlideOver>

      <Modal
        open={Boolean(stockProduct)}
        onClose={() => setStockProduct(null)}
        title="Adjust stock"
        description={stockProduct ? `${stockProduct.name} · Current stock ${stockProduct.stock_qty}` : ""}
        size="sm"
        footer={<><button className="btn" type="button" onClick={() => setStockProduct(null)}>Cancel</button><button className="btn btn-primary" type="button" onClick={saveStockAdjustment} disabled={savingStock || !stockForm.delta || Number(stockForm.delta) === 0}>{savingStock ? "Saving…" : "Adjust stock"}</button></>}
      >
        <div className="space-y-4">
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Quantity delta</span><input className="input" type="number" step="1" placeholder="Use -5 to remove or 10 to add" value={stockForm.delta} onChange={(event) => setStockForm((current) => ({ ...current, delta: event.target.value }))} /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Note</span><textarea className="input min-h-24 resize-y" placeholder="Reason for adjustment" value={stockForm.note} onChange={(event) => setStockForm((current) => ({ ...current, note: event.target.value }))} /></label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={confirmDeactivate}
        title="Deactivate product?"
        message={deactivateTarget ? `${deactivateTarget.name} will no longer appear in inventory or POS searches.` : ""}
        confirmLabel="Deactivate"
        busy={deactivating}
      />
    </div>
  );
}

export default Inventory;

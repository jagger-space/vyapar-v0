import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Plus, Tags, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { createCategory, deleteCategory, getCategories, updateCategory } from "../api/categories.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import DataTable from "../components/DataTable.jsx";
import Modal from "../components/Modal.jsx";
import PageHeader from "../components/PageHeader.jsx";

const emptyForm = { name: "", description: "" };

function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      setCategories(await getCategories());
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load categories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCategories(); }, [loadCategories]);

  const openCreate = () => {
    setEditingCategory(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (category) => {
    setEditingCategory(category);
    setForm({ name: category.name, description: category.description || "" });
    setModalOpen(true);
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    const payload = { name: form.name.trim(), ...(form.description.trim() ? { description: form.description.trim() } : {}) };
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, payload);
        toast.success("Category updated");
      } else {
        await createCategory(payload);
        toast.success("Category created");
      }
      setModalOpen(false);
      await loadCategories();
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to save category");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      toast.success("Category deleted");
      setDeleteTarget(null);
      await loadCategories();
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to delete category");
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(() => [
    { key: "name", header: "Name", render: (category) => <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-100 text-orange-700"><Tags className="h-4 w-4" /></span><span className="font-semibold text-slate-950">{category.name}</span></div> },
    { key: "description", header: "Description", render: (category) => category.description || <span className="text-slate-400">No description</span> },
    { key: "product_count", header: "Products", render: (category) => <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{category.product_count}</span> },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (category) => <div className="flex justify-end gap-1"><button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-950" onClick={() => openEdit(category)} aria-label={`Edit ${category.name}`}><Edit3 className="h-4 w-4" /></button><button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" onClick={() => setDeleteTarget(category)} aria-label={`Delete ${category.name}`}><Trash2 className="h-4 w-4" /></button></div>,
    },
  ], []);

  return (
    <div className="space-y-6">
      <PageHeader title="Categories" description="Organize products into clear inventory groups." actions={<button type="button" className="btn btn-primary" onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</button>} />
      <section className="card overflow-hidden p-0"><DataTable columns={columns} data={categories} loading={loading} emptyMessage="No categories found." /></section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingCategory ? "Edit category" : "Add category"} footer={<><button type="button" className="btn" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" form="category-form" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : editingCategory ? "Save changes" : "Add category"}</button></>}>
        <form id="category-form" className="space-y-4" onSubmit={saveCategory}>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Name</span><input className="input" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={100} required autoFocus /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Description <span className="font-normal text-slate-400">(optional)</span></span><textarea className="input min-h-28 resize-y" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={500} /></label>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete} title="Delete this category?" message={deleteTarget ? `${deleteTarget.name} can only be deleted if it has no products.` : ""} confirmLabel="Delete category" busy={deleting} />
    </div>
  );
}

export default Categories;

import { useEffect, useState } from "react";
import { BookOpen, DatabaseZap, Download, FileText, KeyRound, LoaderCircle, RotateCcw, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { eraseInventory, hardResetSystem } from "../api/admin.js";
import client from "../api/client.js";
import { deleteBillTemplate, getBillTemplateMeta, getBillTemplatePdf, uploadBillTemplate } from "../api/settings.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import Modal from "../components/Modal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useAuthStore } from "../contexts/authStore.js";
import { formatDateTime } from "../utils/date.js";

function Settings() {
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [saving, setSaving] = useState(false);
  const [template, setTemplate] = useState(null);
  const [templateLoading, setTemplateLoading] = useState(true);
  const [templateFile, setTemplateFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [removeTemplateOpen, setRemoveTemplateOpen] = useState(false);
  const [removingTemplate, setRemovingTemplate] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseConfirmation, setEraseConfirmation] = useState("");
  const [erasing, setErasing] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [resetBootstrapPassword, setResetBootstrapPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAdmin) {
      setTemplateLoading(false);
      return;
    }
    getBillTemplateMeta()
      .then(setTemplate)
      .catch((error) => toast.error(error.response?.data?.error?.message ?? "Unable to load bill template settings"))
      .finally(() => setTemplateLoading(false));
  }, [isAdmin]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.new_password !== form.confirm_password) {
      toast.error("New passwords do not match");
      return;
    }

    setSaving(true);
    try {
      await client.put("/auth/password", {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      toast.success("Password changed. Please sign in again.");
      logout();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to change password");
    } finally {
      setSaving(false);
    }
  };

  const handleTemplateUpload = async (event) => {
    event.preventDefault();
    const uploadForm = event.currentTarget;
    if (!templateFile) return;
    if (templateFile.type !== "application/pdf" || templateFile.size > 5 * 1024 * 1024) {
      toast.error("Choose a PDF file no larger than 5 MB");
      return;
    }
    setUploading(true);
    try {
      setTemplate(await uploadBillTemplate(templateFile));
      setTemplateFile(null);
      uploadForm.reset();
      toast.success("Bill template uploaded");
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to upload the template");
    } finally {
      setUploading(false);
    }
  };

  const previewTemplate = async () => {
    const viewer = window.open("", "_blank");
    if (viewer) viewer.opener = null;
    try {
      const bytes = await getBillTemplatePdf();
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      if (viewer) viewer.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      if (viewer) viewer.close();
      toast.error(error.response?.data?.error?.message ?? "Unable to preview the template");
    }
  };

  const removeTemplate = async () => {
    setRemovingTemplate(true);
    try {
      await deleteBillTemplate();
      setTemplate(null);
      setRemoveTemplateOpen(false);
      toast.success("Bill template removed; standard receipt printing restored");
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to remove the template");
    } finally {
      setRemovingTemplate(false);
    }
  };

  const confirmEraseInventory = async () => {
    if (eraseConfirmation !== "ERASE INVENTORY") return;
    setErasing(true);
    try {
      const result = await eraseInventory();
      setEraseOpen(false);
      setEraseConfirmation("");
      toast.success(`Erased ${result.erased.products} products, ${result.erased.categories} categories, and ${result.erased.inventory_txns} stock transactions`);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to erase inventory data");
    } finally {
      setErasing(false);
    }
  };

  const closeReset = () => {
    if (resetting) return;
    setResetOpen(false);
    setResetConfirmation("");
    setResetBootstrapPassword("");
  };

  const confirmHardReset = async () => {
    if (resetConfirmation !== "HARD RESET SHOP POS" || !resetBootstrapPassword) return;
    setResetting(true);
    try {
      await hardResetSystem(resetBootstrapPassword);
      logout();
      toast.success("System reset complete. Configure the first administrator again.");
      navigate("/setup-admin", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to reset the system");
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description={isAdmin ? "Manage your account, user guide, branded bills, and administrative data." : "Manage your password and download the SpareOX POS operating guide."} />

      <section className="overflow-hidden rounded-2xl border border-orange-200 bg-gradient-to-r from-orange-50 to-white shadow-sm">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#ff8c1a] text-[#11145f]"><BookOpen className="h-6 w-6" /></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Help and training</p><h3 className="mt-1 text-lg font-black text-slate-950">SpareOX POS System User Guide</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">A downloadable PDF for administrators and store associates covering billing, payments, inventory, reports, templates, security, and recovery procedures.</p></div></div>
          <a className="btn btn-primary shrink-0" href="/guides/shop-pos-user-guide.pdf" download="SpareOX-POS-User-Guide.pdf"><Download className="h-4 w-4" /> Download PDF guide</a>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="card">
          <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700"><KeyRound className="h-5 w-5" /></span><div><h3 className="font-bold text-slate-900">Change login password</h3><p className="text-sm text-slate-600">Your current password is required.</p></div></div>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Current password</span><input className="input" type="password" value={form.current_password} onChange={(event) => setForm((current) => ({ ...current, current_password: event.target.value }))} autoComplete="current-password" required /></label>
            <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">New password</span><input className="input" type="password" value={form.new_password} onChange={(event) => setForm((current) => ({ ...current, new_password: event.target.value }))} autoComplete="new-password" minLength={8} required /></label>
            <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Confirm new password</span><input className="input" type="password" value={form.confirm_password} onChange={(event) => setForm((current) => ({ ...current, confirm_password: event.target.value }))} autoComplete="new-password" minLength={8} required /></label>
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{saving ? "Changing…" : "Change password"}</button>
          </form>
        </section>

        {isAdmin && <section className="card">
          <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700"><FileText className="h-5 w-5" /></span><div><h3 className="font-bold text-slate-900">Branded bill template</h3><p className="text-sm text-slate-600">Upload a PDF with your logo, address, and business number.</p></div></div>
          {templateLoading ? <div className="flex items-center gap-2 py-5 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading template…</div> : template ? (
            <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="font-semibold text-emerald-900">{template.filename}</p><p className="mt-1 text-xs text-emerald-700">{(template.size / 1024).toFixed(1)} KB · uploaded {formatDateTime(template.uploaded_at)}</p><div className="mt-3 flex gap-2"><button className="btn" type="button" onClick={previewTemplate}>Preview PDF</button><button className="btn border-red-200 text-red-700 hover:bg-red-50" type="button" onClick={() => setRemoveTemplateOpen(true)}><Trash2 className="h-4 w-4" /> Remove</button></div></div>
          ) : <p className="mb-5 rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">No template uploaded. Bills currently use the standard SpareOX POS receipt.</p>}
          <form className="space-y-3" onSubmit={handleTemplateUpload}><input className="input file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold" type="file" accept="application/pdf,.pdf" onChange={(event) => setTemplateFile(event.target.files?.[0] ?? null)} required /><p className="text-xs leading-5 text-slate-500">Maximum 5 MB. The first page becomes the background; keep the lower two-thirds clear enough for invoice rows and totals.</p><button className="btn btn-primary" type="submit" disabled={uploading || !templateFile}>{uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{uploading ? "Uploading…" : template ? "Replace template" : "Upload template"}</button></form>
        </section>}
      </div>

      {isAdmin && <>
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-700"><DatabaseZap className="h-5 w-5" /></span><div><h3 className="font-bold text-red-950">Erase inventory data</h3><p className="mt-1 text-sm text-red-800">Permanently deletes all products, categories, and stock transactions. Historical bills and their item snapshots remain.</p></div></div><button className="btn shrink-0 border-red-600 bg-red-600 text-white hover:bg-red-700" type="button" onClick={() => setEraseOpen(true)}>Erase inventory</button></div>
      </section>

      <section className="rounded-2xl border-2 border-red-700 bg-red-950 p-5 text-white">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-800 text-red-100"><RotateCcw className="h-5 w-5" /></span><div><h3 className="font-bold">Hard-reset SpareOX POS</h3><p className="mt-1 text-sm leading-6 text-red-200">Deletes every user, role, bill, product, category, transaction, and uploaded template. The database schema remains, all sessions are invalidated, and first-admin setup is required again.</p></div></div><button className="btn shrink-0 border-red-500 bg-red-600 text-white hover:bg-red-500" type="button" onClick={() => setResetOpen(true)}>Hard reset system</button></div>
      </section>

      <ConfirmDialog open={removeTemplateOpen} onClose={() => setRemoveTemplateOpen(false)} onConfirm={removeTemplate} title="Remove the bill template?" message="Future bills will print using the standard SpareOX POS receipt layout." confirmLabel="Remove template" busy={removingTemplate} />

      <Modal open={eraseOpen} onClose={() => { setEraseOpen(false); setEraseConfirmation(""); }} title="Erase all inventory data?" description="This destructive action cannot be undone." size="sm" footer={<><button className="btn" type="button" onClick={() => setEraseOpen(false)} disabled={erasing}>Cancel</button><button className="btn border-red-600 bg-red-600 text-white hover:bg-red-700" type="button" onClick={confirmEraseInventory} disabled={erasing || eraseConfirmation !== "ERASE INVENTORY"}>{erasing && <LoaderCircle className="h-4 w-4 animate-spin" />}{erasing ? "Erasing…" : "Erase permanently"}</button></>}>
        <p className="text-sm leading-6 text-slate-600">Type <strong>ERASE INVENTORY</strong> to confirm. Bills, users, and the database itself will not be deleted.</p>
        <input className="input mt-4" value={eraseConfirmation} onChange={(event) => setEraseConfirmation(event.target.value)} placeholder="ERASE INVENTORY" autoComplete="off" />
      </Modal>

      <Modal open={resetOpen} onClose={closeReset} title="Hard-reset the entire system?" description="There is no undo. Back up the database before continuing." size="sm" footer={<><button className="btn" type="button" onClick={closeReset} disabled={resetting}>Cancel</button><button className="btn border-red-700 bg-red-700 text-white hover:bg-red-800" type="button" onClick={confirmHardReset} disabled={resetting || resetConfirmation !== "HARD RESET SHOP POS" || resetBootstrapPassword.length < 12}>{resetting && <LoaderCircle className="h-4 w-4 animate-spin" />}{resetting ? "Resetting…" : "Delete everything"}</button></>}>
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-600">This deletes all application records and invalidates every login. The existing <code>FIRST_ADMIN_BOOTSTRAP_PASSWORD</code> remains in the server environment and must be used on the next setup screen.</p>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Existing bootstrap password</span><input className="input" type="password" value={resetBootstrapPassword} onChange={(event) => setResetBootstrapPassword(event.target.value)} autoComplete="off" minLength={12} /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Type HARD RESET SHOP POS</span><input className="input" value={resetConfirmation} onChange={(event) => setResetConfirmation(event.target.value)} placeholder="HARD RESET SHOP POS" autoComplete="off" /></label>
        </div>
      </Modal>
      </>}
    </div>
  );
}

export default Settings;

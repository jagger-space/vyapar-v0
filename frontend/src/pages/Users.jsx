import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { createUser, deleteUser, getUsers, updateUser } from "../api/users.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import DataTable from "../components/DataTable.jsx";
import Modal from "../components/Modal.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { useAuthStore } from "../contexts/authStore.js";
import { formatDateTime } from "../utils/date.js";

const emptyForm = { username: "", full_name: "", role: "ASSOCIATE", password: "", is_active: true };

function Users() {
  const currentUser = useAuthStore((state) => state.user);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await getUsers());
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const openCreate = () => {
    setEditingUser(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    setForm({ username: user.username, full_name: user.full_name, role: user.role, password: "", is_active: user.is_active });
    setModalOpen(true);
  };

  const saveUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        const payload = { full_name: form.full_name.trim(), role: form.role, is_active: form.is_active };
        if (form.password) payload.password = form.password;
        await updateUser(editingUser.id, payload);
        toast.success("User updated");
      } else {
        const created = await createUser({ username: form.username.trim(), full_name: form.full_name.trim(), role: form.role, password: form.password });
        if (!form.is_active) await updateUser(created.id, { is_active: false });
        toast.success(form.role === "ADMIN" ? "Administrator created" : "User created");
      }
      setModalOpen(false);
      await loadUsers();
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to save user");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteUser(deleteTarget.id);
      toast.success("User permanently deleted");
      setDeleteTarget(null);
      await loadUsers();
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to delete user");
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(() => [
    { key: "username", header: "Username", render: (user) => <span className="font-semibold text-slate-950">{user.username}</span> },
    { key: "full_name", header: "Full name" },
    { key: "role", header: "Role", render: (user) => <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.role === "ADMIN" ? "bg-violet-100 text-violet-700" : "bg-slate-100 text-slate-700"}`}>{user.role}</span> },
    { key: "active", header: "Active", render: (user) => <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.is_active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{user.is_active ? "Active" : "Inactive"}</span> },
    { key: "created_at", header: "Created", render: (user) => formatDateTime(user.created_at) },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (user) => (
        <div className="flex justify-end gap-1">
          <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-950" onClick={() => openEdit(user)} aria-label={`Edit ${user.full_name}`}><Edit3 className="h-4 w-4" /></button>
          <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30" onClick={() => setDeleteTarget(user)} disabled={user.id === currentUser?.id} title={user.id === currentUser?.id ? "You cannot delete yourself" : undefined} aria-label={`Delete ${user.full_name}`}><Trash2 className="h-4 w-4" /></button>
        </div>
      ),
    },
  ], [currentUser?.id]);

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Manage staff access, roles, and backup administrators." actions={<button type="button" className="btn btn-primary" onClick={openCreate}><UserPlus className="h-4 w-4" /> Add User</button>} />
      <section className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
        <div className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-400 text-[#11145f]"><ShieldCheck className="h-5 w-5" /></span><div><h3 className="font-bold text-slate-950">Backup administrator</h3><p className="mt-1 text-sm text-slate-600">Choose ADMIN when adding a trusted second administrator. They receive the same system rights.</p></div></div>
      </section>
      <section className="card overflow-hidden p-0"><DataTable columns={columns} data={users} loading={loading} emptyMessage="No users found." /></section>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingUser ? "Edit user" : "Add user"} description={editingUser ? "Update access, role, or login password." : "Create a staff or backup administrator account."} footer={<><button type="button" className="btn" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" form="user-form" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : editingUser ? "Save changes" : "Create user"}</button></>}>
        <form id="user-form" className="space-y-4" onSubmit={saveUser}>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Username</span><input className="input" value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} disabled={Boolean(editingUser)} maxLength={100} autoComplete="off" required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Full name</span><input className="input" value={form.full_name} onChange={(event) => setForm((current) => ({ ...current, full_name: event.target.value }))} required /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Role</span><select className="input" value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}><option value="ASSOCIATE">Associate</option><option value="ADMIN">Administrator</option></select></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Password {editingUser && <span className="font-normal text-slate-400">(leave blank to keep current)</span>}</span><input className="input" type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} minLength={8} autoComplete="new-password" required={!editingUser} /></label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3"><span><span className="block text-sm font-semibold text-slate-800">Active access</span><span className="block text-xs text-slate-500">Inactive users cannot sign in.</span></span><input className="h-5 w-5 accent-orange-500" type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} disabled={editingUser?.id === currentUser?.id} /></label>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete} title="Permanently delete this user?" message={deleteTarget ? `${deleteTarget.full_name}'s account will be removed. Historical bills remain, but their associate will be shown as a deleted user.` : ""} confirmLabel="Delete user" busy={deleting} />
    </div>
  );
}

export default Users;

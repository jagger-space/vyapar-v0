import { useState } from "react";
import { KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import client from "../api/client.js";
import BrandLogo from "../components/BrandLogo.jsx";
import DeveloperCredit from "../components/DeveloperCredit.jsx";
import { useAuthStore } from "../contexts/authStore.js";

function SetupAdmin() {
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    password: "",
    confirm_password: "",
    bootstrap_password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const setSession = useAuthStore((state) => state.setSession);
  const navigate = useNavigate();

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const response = await client.post("/auth/bootstrap-admin", {
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        password: form.password,
        bootstrap_password: form.bootstrap_password,
      });
      setSession(response.data.token, response.data.user);
      toast.success("First administrator configured");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to configure administrator");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#ffc09a_0,_#ff9c70_35%,_#1017b8_100%)] px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-white/60 bg-white p-7 shadow-2xl shadow-[#090d73]/30 sm:p-9">
        <BrandLogo variant="banner" className="mb-6 h-20 w-auto max-w-full rounded-2xl" />
        <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-orange-400 text-[#11145f]">
          <ShieldCheck className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Configure first administrator</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This one-time flow requires the bootstrap password held by the system owner.
        </p>

        <form className="mt-7 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Full name</span>
            <input className="input" name="full_name" value={form.full_name} onChange={updateField} autoComplete="name" required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Username or email</span>
            <input className="input" name="username" value={form.username} onChange={updateField} autoComplete="username" maxLength={50} required />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">New login password</span>
            <input className="input" name="password" type="password" value={form.password} onChange={updateField} autoComplete="new-password" minLength={8} required />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Confirm password</span>
            <input className="input" name="confirm_password" type="password" value={form.confirm_password} onChange={updateField} autoComplete="new-password" minLength={8} required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <KeyRound className="h-4 w-4" /> Bootstrap password
            </span>
            <input className="input" name="bootstrap_password" type="password" value={form.bootstrap_password} onChange={updateField} autoComplete="off" minLength={12} required />
          </label>
          <button className="btn btn-primary mt-2 w-full sm:col-span-2" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {submitting ? "Configuring…" : "Create administrator"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already configured? <Link className="font-semibold text-[#1017b8]" to="/login">Return to sign in</Link>
        </p>
        <footer className="mt-7 border-t border-[#ffc09a] pt-5 text-center"><DeveloperCredit /></footer>
      </section>
    </main>
  );
}

export default SetupAdmin;

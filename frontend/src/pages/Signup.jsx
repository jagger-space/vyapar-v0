import { useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import BrandLogo from "../components/BrandLogo.jsx";
import DeveloperCredit from "../components/DeveloperCredit.jsx";
import { useAuthStore } from "../contexts/authStore.js";

function Signup() {
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    password: "",
    confirm_password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);
  const signup = useAuthStore((state) => state.signup);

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
      await signup(form.full_name.trim(), form.username.trim(), form.password);
      setCreated(true);
    } catch (error) {
      toast.error(error.response?.data?.error?.message ?? "Unable to create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#ffc09a_0,_#ff9c70_35%,_#1017b8_100%)] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/60 bg-white p-7 shadow-2xl shadow-[#090d73]/30 sm:p-9">
        <BrandLogo variant="banner" className="mb-6 h-20 w-auto max-w-full rounded-2xl" />

        {created ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h1 className="mt-5 text-2xl font-bold text-slate-950">Account submitted</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              An administrator must approve your account before you can sign in.
            </p>
            <Link className="btn btn-primary mt-7 w-full" to="/login">
              Return to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">Request an account</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              New staff accounts remain inactive until approved by an administrator.
            </p>

            <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Full name</span>
                <input className="input" name="full_name" value={form.full_name} onChange={updateField} autoComplete="name" required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Username or email</span>
                <input className="input" name="username" value={form.username} onChange={updateField} autoComplete="username" maxLength={50} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
                <input className="input" name="password" type="password" value={form.password} onChange={updateField} autoComplete="new-password" minLength={8} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Confirm password</span>
                <input className="input" name="confirm_password" type="password" value={form.confirm_password} onChange={updateField} autoComplete="new-password" minLength={8} required />
              </label>
              <button className="btn btn-primary w-full" type="submit" disabled={submitting}>
                {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {submitting ? "Submitting…" : "Request account"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              Already approved? <Link className="font-semibold text-[#1017b8] hover:text-[#090d73]" to="/login">Sign in</Link>
            </p>
          </>
        )}
        <footer className="mt-7 border-t border-[#ffc09a] pt-5 text-center"><DeveloperCredit /></footer>
      </section>
    </main>
  );
}

export default Signup;

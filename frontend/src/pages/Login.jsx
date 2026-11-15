import { useEffect, useState } from "react";
import { LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo.jsx";
import DeveloperCredit from "../components/DeveloperCredit.jsx";
import { useAuthStore } from "../contexts/authStore.js";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (token && user) {
      navigate(user.role === "ADMIN" ? "/dashboard" : "/pos", {
        replace: true,
      });
    }
  }, [navigate, token, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const authenticatedUser = await login(username.trim(), password);
      toast.success(`Welcome, ${authenticatedUser.full_name}`);
      navigate(authenticatedUser.role === "ADMIN" ? "/dashboard" : "/pos", {
        replace: true,
      });
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message ??
          "Unable to sign in. Check your credentials and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#ffc09a_0,_#ff9c70_35%,_#1017b8_100%)] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/60 bg-white p-7 shadow-2xl shadow-[#090d73]/30 sm:p-9">
        <div className="mb-8">
          <BrandLogo variant="banner" className="mb-6 h-20 w-auto max-w-full rounded-2xl" />
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#1017b8]">SpareOX POS</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Sign in to your store</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Use your staff account to continue to billing and inventory.</p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Username or email</span>
            <span className="relative block">
              <UserRound className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                className="input pl-10"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                autoFocus
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
            <span className="relative block">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                className="input pl-10"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </span>
          </label>

          <button className="btn btn-primary w-full" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
          <p>
            Need a staff account?{" "}
            <Link className="font-semibold text-[#1017b8] hover:text-[#090d73]" to="/signup">
              Request access
            </Link>
          </p>
          <p>
            Setting up this store?{" "}
            <Link className="font-semibold text-slate-700 hover:text-slate-950" to="/setup-admin">
              Configure first administrator
            </Link>
          </p>
        </div>

        <footer className="mt-7 space-y-3 border-t border-[#ffc09a] pt-5 text-center">
          <DeveloperCredit />
          <p className="text-[11px] font-medium text-slate-400">SpareOX POS v1.0 · LAN only</p>
        </footer>
      </section>
    </main>
  );
}

export default Login;

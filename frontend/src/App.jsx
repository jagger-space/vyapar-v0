import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { LoaderCircle } from "lucide-react";
import BrandLogo from "./components/BrandLogo.jsx";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { useAuthStore } from "./contexts/authStore.js";
import BillDetail from "./pages/BillDetail.jsx";
import Bills from "./pages/Bills.jsx";
import Categories from "./pages/Categories.jsx";
import Inventory from "./pages/Inventory.jsx";
import Login from "./pages/Login.jsx";
import POS from "./pages/POS.jsx";
import Settings from "./pages/Settings.jsx";
import SetupAdmin from "./pages/SetupAdmin.jsx";
import Signup from "./pages/Signup.jsx";
import Users from "./pages/Users.jsx";

const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Insights = lazy(() => import("./pages/Insights.jsx"));
const VerifyBill = lazy(() => import("./pages/VerifyBill.jsx"));
const VerificationHistory = lazy(() => import("./pages/VerificationHistory.jsx"));

function RoleHome() {
  const role = useAuthStore((state) => state.user?.role);
  return <Navigate to={role === "ADMIN" ? "/dashboard" : "/pos"} replace />;
}

function App() {
  const hydrate = useAuthStore((state) => state.hydrate);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!hasHydrated) {
    return (
      <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_left,_#fee2e2_0,_#fef2f2_35%,_#fafafa_100%)] px-4">
        <div className="text-center" role="status" aria-live="polite">
          <BrandLogo className="mx-auto h-16 w-16 rounded-2xl shadow-xl" />
          <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-[#4b5563]">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Restoring Shop POS…
          </div>
        </div>
      </main>
    );
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<div className="grid min-h-screen place-items-center bg-slate-100 text-sm font-semibold text-slate-500">Loading dashboard…</div>}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/setup-admin" element={<SetupAdmin />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<RoleHome />} />
              <Route path="pos" element={<POS />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="bills" element={<Bills />} />
              <Route path="bills/:id" element={<BillDetail />} />
              <Route path="verify-bill" element={<VerifyBill />} />
              <Route path="settings" element={<Settings />} />

              <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="users" element={<Users />} />
                <Route path="categories" element={<Categories />} />
                <Route path="insights" element={<Insights />} />
                <Route path="verification-history" element={<VerificationHistory />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: { borderRadius: "12px", color: "#0f172a" },
        }}
      />
    </BrowserRouter>
  );
}

export default App;

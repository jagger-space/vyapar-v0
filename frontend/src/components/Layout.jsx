import { useState } from "react";
import {
  BarChart3,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  ReceiptText,
  ScanLine,
  Settings,
  ShoppingCart,
  Tags,
  UsersRound,
  X,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../contexts/authStore.js";
import AppFooter from "./AppFooter.jsx";
import BrandLogo from "./BrandLogo.jsx";

const adminNavigation = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "POS", to: "/pos", icon: ShoppingCart },
  { label: "Inventory", to: "/inventory", icon: PackageSearch },
  { label: "Bills", to: "/bills", icon: ReceiptText },
  { label: "Verify Bill", to: "/verify-bill", icon: ScanLine },
  { label: "Verification History", to: "/verification-history", icon: History },
  { label: "Users", to: "/users", icon: UsersRound },
  { label: "Categories", to: "/categories", icon: Tags },
  { label: "Insights", to: "/insights", icon: BarChart3 },
  { label: "Settings", to: "/settings", icon: Settings },
];

const associateNavigation = [
  { label: "POS (Billing)", to: "/pos", icon: ShoppingCart },
  { label: "Inventory", to: "/inventory", icon: PackageSearch },
  { label: "My Bills", to: "/bills", icon: ReceiptText },
  { label: "Verify Bill", to: "/verify-bill", icon: ScanLine },
  { label: "Settings", to: "/settings", icon: Settings },
];

function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigation = user?.role === "ADMIN" ? adminNavigation : associateNavigation;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const activeItem = navigation.find(
    (item) =>
      location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
  );

  return (
    <div className="min-h-screen bg-[#fff7f1]">
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-[#090d73]/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}

      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#1017b8] shadow-xl transition-transform print:hidden lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/15 px-5">
          <NavLink
            to={user?.role === "ADMIN" ? "/dashboard" : "/pos"}
            className="flex items-center gap-3"
          >
            <BrandLogo className="h-11 w-11 rounded-xl shadow-sm" />
            <span>
              <span className="block text-sm font-black tracking-wide text-white">SpareOX POS</span>
              <span className="block text-xs text-blue-100">Store operations</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="rounded-lg p-2 text-blue-100 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Primary navigation">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#ff8c1a] text-[#11145f] shadow-sm"
                    : "text-blue-50 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/15 p-4">
          <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
          <p className="mt-0.5 text-xs text-blue-100">@{user?.username}</p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col print:pl-0 lg:pl-64">
        <header className="app-topbar sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#ffc09a] bg-white/95 px-4 shadow-sm backdrop-blur print:hidden sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {activeItem?.label ?? "SpareOX POS"}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">{user?.full_name}</p>
              <p className="text-xs text-slate-500">{user?.username}</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tracking-wide text-slate-700">
              {user?.role}
            </span>
            <button type="button" className="btn" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 print:p-0 sm:p-6 lg:p-8">
          <Outlet />
        </main>
        <AppFooter />
      </div>
    </div>
  );
}

export default Layout;

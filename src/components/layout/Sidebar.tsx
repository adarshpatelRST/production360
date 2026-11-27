import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Building2,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Clock,
  GitPullRequest,
  LayoutDashboard,
  Package,
  PackageCheck,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { getPermittedModules, NavModuleConfig } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';

const ICON_MAP: Record<NavModuleConfig['iconName'], React.ReactNode> = {
  LayoutDashboard: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  Building2: <Building2 className="w-4 h-4 shrink-0" />,
  Users: <Users className="w-4 h-4 shrink-0" />,
  Package: <Package className="w-4 h-4 shrink-0" />,
  Truck: <Truck className="w-4 h-4 shrink-0" />,
  Boxes: <Boxes className="w-4 h-4 shrink-0" />,
  CalendarRange: <CalendarRange className="w-4 h-4 shrink-0" />,
  ClipboardList: <ClipboardList className="w-4 h-4 shrink-0" />,
  ClipboardCheck: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  Clock: <Clock className="w-4 h-4 shrink-0" />,
  ShieldCheck: <ShieldCheck className="w-4 h-4 shrink-0" />,
  GitPullRequest: <GitPullRequest className="w-4 h-4 shrink-0" />,
  PackageCheck: <PackageCheck className="w-4 h-4 shrink-0" />,
  BarChart3: <BarChart3 className="w-4 h-4 shrink-0" />,
};

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { currentUser } = useAppState();
  if (!currentUser) return null;

  const permittedModules = getPermittedModules(currentUser.role);
  const groups = Array.from(new Set(permittedModules.map((m) => m.group)));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#142B4A] text-slate-100 select-none overflow-hidden">
      {/* Brand header */}
      <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 shrink-0">
        <NavLink
          to="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none"
        >
          <span className="relative w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-white font-display font-bold text-sm tracking-tight">
            <span>P3</span>
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-[3px] bg-[#F28C28] border-2 border-[#142B4A]"
            />
          </span>
          <span className="font-display font-semibold text-base tracking-tight text-white">
            Production<span className="text-[#F28C28]">360</span>
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Role-filtered navigation */}
      <nav
        aria-label="Primary Sidebar Navigation"
        className="flex-1 sidebar-scroll px-3 py-4 space-y-5"
      >
        {groups.map((group) => {
          const items = permittedModules.filter((m) => m.group === group);
          return (
            <div key={group}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-400 tracking-wide">
                {group}
              </div>
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.id}>
                    <NavLink
                      to={item.path}
                      onClick={onCloseMobile}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-[oklch(0.97_0.02_269.94/0.19)] text-white shadow-xs'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className={isActive ? 'text-[#F28C28]' : ''}>
                            {ICON_MAP[item.iconName]}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Quiet demo footer */}
      <div className="px-4 py-3 border-t border-white/10 text-xs text-slate-400 shrink-0">
        <div className="font-medium text-slate-200 truncate">{currentUser.role}</div>
        <div className="mt-0.5 text-[11px] text-slate-400">
          Demo Environment · Client-Side State
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile overlay sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};

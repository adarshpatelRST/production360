import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Factory,
  LogOut,
  Menu,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import { ALL_MODULES, getPermittedModules } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { UserRole } from '../../types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DemoGuideDrawer } from './DemoGuideDrawer';

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenMobileMenu }) => {
  const {
    data,
    currentUser,
    selectedCompanyId,
    selectedPlantId,
    setSelectedCompanyId,
    setSelectedPlantId,
    scopedPlants,
    notifications,
    switchRoleDemo,
    logout,
    resetDemoData,
  } = useAppState();

  const location = useLocation();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [demoGuideOpen, setDemoGuideOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const roleSwitcherRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (
        roleSwitcherRef.current &&
        !roleSwitcherRef.current.contains(e.target as Node)
      ) {
        setRoleSwitcherOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setRoleSwitcherOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentModule = useMemo(
    () => ALL_MODULES.find((m) => location.pathname.startsWith(m.path)) ?? ALL_MODULES[0],
    [location.pathname]
  );

  const permittedModules = useMemo(
    () => (currentUser ? getPermittedModules(currentUser.role) : []),
    [currentUser]
  );

  const searchResults = useMemo(() => {
    if (!currentUser) return [];
    const q = searchTerm.trim().toLowerCase();
    const results: { label: string; category: string; path: string }[] = [];

    permittedModules.forEach((mod) => {
      if (!q || mod.label.toLowerCase().includes(q)) {
        results.push({ label: mod.label, category: 'Module', path: mod.path });
      }
    });

    if (q.length >= 2) {
      if (permittedModules.some((m) => m.id === 'work-orders')) {
        data.workOrders
          .filter(
            (w) =>
              w.workOrderNumber.toLowerCase().includes(q) ||
              w.productName.toLowerCase().includes(q)
          )
          .slice(0, 4)
          .forEach((w) =>
            results.push({
              label: `${w.workOrderNumber} · ${w.productName}`,
              category: 'Work Order',
              path: '/work-orders',
            })
          );
      }
      if (permittedModules.some((m) => m.id === 'products')) {
        data.products
          .filter(
            (p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)
          )
          .slice(0, 4)
          .forEach((p) =>
            results.push({
              label: `${p.code} · ${p.name}`,
              category: 'Product',
              path: '/products',
            })
          );
      }
      if (permittedModules.some((m) => m.id === 'inventory')) {
        data.rawMaterials
          .filter(
            (m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q)
          )
          .slice(0, 4)
          .forEach((m) =>
            results.push({
              label: `${m.code} · ${m.name}`,
              category: 'Raw Material',
              path: '/inventory',
            })
          );
      }
    }

    return results.slice(0, 8);
  }, [currentUser, searchTerm, permittedModules, data]);

  if (!currentUser) return null;

  const canSwitchCompanyOrPlant =
    currentUser.role === UserRole.SUPER_ADMIN ||
    currentUser.role === UserRole.PRODUCTION_MANAGER ||
    currentUser.role === UserRole.STORE_PROCUREMENT_MANAGER ||
    currentUser.role === UserRole.QUALITY_MANAGER;

  const activeCompany = data.companies.find((c) => c.id === selectedCompanyId);
  const activePlant = data.plants.find((p) => p.id === selectedPlantId);
  const assignedPlant = data.plants.find((p) => p.id === currentUser.plantId);

  const userInitials = currentUser.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Mobile menu toggle + Breadcrumb & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#142B4A] transition-colors shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-500 leading-none mb-1"
            >
              <span className="truncate max-w-[160px]">
                {activeCompany?.name ?? 'Production360'}
              </span>
              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="whitespace-nowrap">{currentModule.group}</span>
              <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="text-[#142B4A] font-medium whitespace-nowrap">
                {currentModule.label}
              </span>
            </nav>
            <h1 className="font-display text-sm sm:text-base font-semibold text-[#142B4A] leading-tight truncate">
              {currentModule.label}
            </h1>
          </div>
        </div>

        {/* Right: Minimal Utility Bar (Search, Notifications, Profile) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Compact Search */}
          <div className="relative" ref={searchRef}>
            <div className="relative hidden lg:block">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onFocus={() => {
                  setSearchOpen(true);
                  setNotifOpen(false);
                  setProfileOpen(false);
                  setRoleSwitcherOpen(false);
                }}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search modules or records..."
                aria-label="Search modules and records"
                className="h-9 w-48 xl:w-56 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-[#253449] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A] transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                setNotifOpen(false);
                setProfileOpen(false);
                setRoleSwitcherOpen(false);
              }}
              aria-label="Search"
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#142B4A] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {searchOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white border border-slate-200 rounded-xl shadow-[0_10px_28px_rgba(20,43,74,0.12)] overflow-hidden z-40">
                <div className="p-2.5 lg:hidden border-b border-slate-100">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search modules or records..."
                      className="w-full h-9 pl-8 pr-3 text-xs border border-slate-200 rounded-lg text-[#253449] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A]"
                      autoFocus
                    />
                  </div>
                </div>
                <div className="max-h-72 overflow-y-auto py-1">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      No matching permitted records found.
                    </div>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={`${res.path}-${idx}`}
                        type="button"
                        onClick={() => {
                          navigate(res.path);
                          setSearchOpen(false);
                          setSearchTerm('');
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[#142B4A] truncate">
                          {res.label}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {res.category}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Stakeholder Demo Walkthrough Button */}
          <button
            type="button"
            onClick={() => {
              setDemoGuideOpen(true);
              setNotifOpen(false);
              setProfileOpen(false);
              setRoleSwitcherOpen(false);
              setSearchOpen(false);
            }}
            aria-label="Open Demo Walkthrough Guide"
            title="Stakeholder Demo Walkthrough"
            className="h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-[#142B4A] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <BookOpen className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />
            <span className="hidden md:inline">Demo Guide</span>
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
                setRoleSwitcherOpen(false);
                setSearchOpen(false);
              }}
              aria-label={`Notifications (${notifications.length})`}
              className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#142B4A] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F28C28] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums leading-none">
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-[0_10px_28px_rgba(20,43,74,0.12)] overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#142B4A]">
                    Notifications
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                    {notifications.length} unread
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No active alerts for the selected plant context.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          navigate(n.targetRoute);
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#142B4A] truncate">
                            {n.title}
                          </span>
                          <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                            {n.timestampLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#253449]/80 mt-1 line-clamp-2 leading-relaxed">
                          {n.description}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Subtle Vertical Divider */}
          <div className="hidden sm:block h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* Minimal Profile Trigger (Avatar + Name + Arrow only) */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
                setRoleSwitcherOpen(false);
                setSearchOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              className="h-9 flex items-center gap-2 pl-1.5 pr-2 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/25"
            >
              <span className="w-7 h-7 rounded-md bg-[#142B4A] text-white font-display text-xs font-semibold flex items-center justify-center shrink-0">
                {userInitials}
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-[#142B4A] max-w-[136px] truncate">
                {currentUser.name}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                  profileOpen ? 'rotate-180 text-[#142B4A]' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-[0_12px_32px_rgba(20,43,74,0.14)] overflow-hidden z-40">
                {/* Secondary User Info Moved Into Profile Dropdown */}
                <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F5F7FA] space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-lg bg-[#142B4A] text-white font-display text-xs font-semibold flex items-center justify-center shrink-0">
                      {userInitials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#142B4A] truncate">
                        {currentUser.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {currentUser.email}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Employee ID</span>
                      <span className="font-mono font-medium text-[#253449] tabular-nums">
                        {currentUser.employeeCode}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Current Role</span>
                      <span className="font-medium text-[#142B4A] truncate block">
                        {currentUser.role}
                      </span>
                    </div>
                    <div className="col-span-2 mt-1">
                      <span className="text-slate-400 block">Assigned Plant</span>
                      <span className="font-medium text-[#253449] truncate block">
                        {assignedPlant?.name ?? activePlant?.name ?? 'All Plants'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Workspace Context Switcher (Moved out of topbar for clean spacing) */}
                {canSwitchCompanyOrPlant && (
                  <div className="p-3 border-b border-slate-200 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#142B4A]" aria-hidden="true" />
                      <span>Workspace Scope</span>
                    </div>
                    <div className="space-y-1.5">
                      <select
                        value={selectedCompanyId}
                        onChange={(e) => setSelectedCompanyId(e.target.value)}
                        aria-label="Select Company"
                        className="w-full h-8 px-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-[#253449] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A]"
                      >
                        {data.companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <div className="relative flex items-center">
                        <Factory
                          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none"
                          aria-hidden="true"
                        />
                        <select
                          value={selectedPlantId}
                          onChange={(e) => setSelectedPlantId(e.target.value)}
                          aria-label="Select Plant"
                          className="w-full h-8 pl-8 pr-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-[#253449] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A]"
                        >
                          <option value="all">All Plants ({scopedPlants.length})</option>
                          {scopedPlants.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setResetConfirmOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-[#253449] hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Reset Demo Data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate('/login');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>

                <div className="px-4 py-2 bg-[#F5F7FA] border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Demo Environment</span>
                  <span>Client-Side State</span>
                </div>
              </div>
            )}
          </div>

          {/* Dedicated Switch Demo Role Icon & Popover (Super Admin only) */}
          {currentUser.role === UserRole.SUPER_ADMIN && (
            <div className="relative" ref={roleSwitcherRef}>
              <button
                type="button"
                onClick={() => {
                  setRoleSwitcherOpen((v) => !v);
                  setProfileOpen(false);
                  setNotifOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Switch Demo Role"
                aria-expanded={roleSwitcherOpen}
                aria-haspopup="menu"
                title="Switch Demo Role"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/25 ${
                  roleSwitcherOpen
                    ? 'bg-[#142B4A] text-[#F28C28]'
                    : 'text-[#142B4A] hover:bg-slate-100'
                }`}
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
              </button>

              {roleSwitcherOpen && (
                <div
                  role="menu"
                  aria-label="Switch Demo Role"
                  className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-[0_12px_32px_rgba(20,43,74,0.14)] overflow-hidden z-40 p-2.5"
                >
                  <div className="px-2 py-1.5 text-xs font-semibold text-slate-600 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />
                    <span>Switch Demo Role</span>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {Object.values(UserRole).map((role) => {
                      const active = currentUser.role === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            switchRoleDemo(role);
                            setRoleSwitcherOpen(false);
                            navigate('/dashboard');
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-[#142B4A] text-white font-semibold'
                              : 'text-[#253449] hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate">{role}</span>
                          {active && (
                            <Check className="w-4 h-4 text-[#F28C28] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetDemoData();
          navigate('/dashboard');
        }}
        title="Reset Demo Data?"
        description="This restores all companies, plants, BOMs, inventory balances, work orders, shifts, quality records, and requests back to their initial seed state."
        confirmLabel="Reset Data"
        destructive
      />

      <DemoGuideDrawer
        open={demoGuideOpen}
        onClose={() => setDemoGuideOpen(false)}
      />
    </>
  );
};

import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  Building2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Factory,
  Layers,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { UserRole } from '../types';

const ORDERED_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.PRODUCTION_MANAGER,
  UserRole.SUPERVISOR,
  UserRole.OPERATOR,
  UserRole.STORE_PROCUREMENT_MANAGER,
  UserRole.QUALITY_MANAGER,
];

const ROLE_ICON_MAP: Record<UserRole, React.ReactNode> = {
  [UserRole.SUPER_ADMIN]: <Building2 className="w-4 h-4" aria-hidden="true" />,
  [UserRole.PRODUCTION_MANAGER]: <Factory className="w-4 h-4" aria-hidden="true" />,
  [UserRole.SUPERVISOR]: <ClipboardList className="w-4 h-4" aria-hidden="true" />,
  [UserRole.OPERATOR]: <ClipboardCheck className="w-4 h-4" aria-hidden="true" />,
  [UserRole.STORE_PROCUREMENT_MANAGER]: <Boxes className="w-4 h-4" aria-hidden="true" />,
  [UserRole.QUALITY_MANAGER]: <ShieldCheck className="w-4 h-4" aria-hidden="true" />,
};

const ROLE_SHORT_LABEL: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.PRODUCTION_MANAGER]: 'Plant / Production Manager',
  [UserRole.SUPERVISOR]: 'Supervisor',
  [UserRole.OPERATOR]: 'Operator',
  [UserRole.STORE_PROCUREMENT_MANAGER]: 'Store & Procurement Manager',
  [UserRole.QUALITY_MANAGER]: 'Quality Manager / Inspector',
};

const FEATURE_HIGHLIGHTS = [
  {
    title: 'Production Tracking',
    detail: 'Work orders, shifts & daily output',
    icon: <Layers className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />,
  },
  {
    title: 'Inventory Management',
    detail: 'BOM readiness & stock control',
    icon: <Boxes className="w-4 h-4 text-[#142B4A]" aria-hidden="true" />,
  },
  {
    title: 'Quality Control',
    detail: 'Inspections & released goods',
    icon: <ShieldCheck className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />,
  },
];

const ManufacturingIllustration: React.FC = () => (
  <div className="relative w-full max-w-[540px]">
    <svg
      viewBox="0 0 540 272"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Illustration of a modern manufacturing facility, production workflow pipeline, and operational analytics"
      className="w-full h-auto drop-shadow-[0_12px_28px_rgba(20,43,74,0.08)]"
    >
      <defs>
        <pattern id="p360-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="0.6"
            strokeOpacity="0.45"
          />
        </pattern>
        <linearGradient id="p360-navy-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#142B4A" />
          <stop offset="100%" stopColor="#1E3F6B" />
        </linearGradient>
        <linearGradient id="p360-orange-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F28C28" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F28C28" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <rect
        x="1"
        y="1"
        width="538"
        height="270"
        rx="16"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="1.2"
      />
      <rect x="12" y="12" width="516" height="248" rx="11" fill="url(#p360-grid)" />

      <circle cx="496" cy="40" r="34" fill="#F28C28" fillOpacity="0.08" />
      <circle cx="496" cy="40" r="20" stroke="#F28C28" strokeOpacity="0.25" strokeWidth="1.2" strokeDasharray="3 3" />
      <rect x="24" y="24" width="6" height="6" rx="1.5" fill="#F28C28" />
      <rect x="36" y="24" width="6" height="6" rx="1.5" fill="#142B4A" fillOpacity="0.25" />

      <g transform="translate(24, 44)">
        <rect
          x="0"
          y="0"
          width="244"
          height="136"
          rx="10"
          fill="#F5F7FA"
          stroke="#DCE3EC"
          strokeWidth="1"
        />
        <text
          x="14"
          y="21"
          fill="#142B4A"
          fontSize="10"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Plant Operations Hub
        </text>
        <text
          x="14"
          y="34"
          fill="#64748B"
          fontSize="8.5"
          fontFamily="DM Sans, sans-serif"
        >
          Multi-bay assembly &amp; warehouse stores
        </text>

        <line x1="14" y1="118" x2="230" y2="118" stroke="#CBD5E1" strokeWidth="1.5" />

        <path
          d="M22 118 V66 L54 50 V66 L86 50 V66 L118 50 V118 H22 Z"
          fill="url(#p360-navy-grad)"
        />
        <line x1="30" y1="62" x2="50" y2="53" stroke="#F28C28" strokeWidth="2" strokeLinecap="round" />
        <line x1="62" y1="62" x2="82" y2="53" stroke="#F28C28" strokeWidth="2" strokeLinecap="round" />
        <line x1="94" y1="62" x2="114" y2="53" stroke="#F28C28" strokeWidth="2" strokeLinecap="round" />

        <rect x="30" y="74" width="16" height="9" rx="1.5" fill="#FFFFFF" fillOpacity="0.88" />
        <rect x="52" y="74" width="16" height="9" rx="1.5" fill="#FFFFFF" fillOpacity="0.88" />
        <rect x="74" y="74" width="16" height="9" rx="1.5" fill="#FFFFFF" fillOpacity="0.88" />
        <rect x="96" y="74" width="14" height="9" rx="1.5" fill="#F28C28" />

        <rect x="32" y="93" width="22" height="25" rx="2" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="34" y1="101" x2="52" y2="101" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="34" y1="109" x2="52" y2="109" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />

        <rect x="64" y="93" width="22" height="25" rx="2" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="66" y1="101" x2="84" y2="101" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="66" y1="109" x2="84" y2="109" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />

        <rect x="122" y="70" width="64" height="48" rx="3" fill="#FFFFFF" stroke="#142B4A" strokeWidth="1.4" />
        <rect x="122" y="64" width="64" height="7" rx="2" fill="#F28C28" />
        <rect x="131" y="79" width="18" height="10" rx="1.5" fill="#142B4A" fillOpacity="0.15" stroke="#142B4A" strokeOpacity="0.35" strokeWidth="0.8" />
        <rect x="155" y="79" width="22" height="10" rx="1.5" fill="#F28C28" fillOpacity="0.22" stroke="#F28C28" strokeWidth="0.8" />
        <rect x="131" y="94" width="22" height="10" rx="1.5" fill="#F28C28" fillOpacity="0.22" stroke="#F28C28" strokeWidth="0.8" />
        <rect x="159" y="94" width="18" height="10" rx="1.5" fill="#142B4A" fillOpacity="0.15" stroke="#142B4A" strokeOpacity="0.35" strokeWidth="0.8" />

        <rect x="194" y="102" width="26" height="16" rx="2" fill="#142B4A" />
        <rect x="197" y="93" width="20" height="9" rx="1.5" fill="#F28C28" />
        <rect x="200" y="85" width="14" height="8" rx="1.5" fill="#142B4A" fillOpacity="0.7" />
      </g>

      <g transform="translate(282, 44)">
        <rect
          x="0"
          y="0"
          width="234"
          height="136"
          rx="10"
          fill="#FFFFFF"
          stroke="#DCE3EC"
          strokeWidth="1"
        />
        <text
          x="14"
          y="21"
          fill="#142B4A"
          fontSize="10"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Production &amp; Quality Analytics
        </text>
        <text
          x="14"
          y="34"
          fill="#64748B"
          fontSize="8.5"
          fontFamily="DM Sans, sans-serif"
        >
          Planned vs. good output · Yield trend
        </text>

        <line x1="16" y1="54" x2="218" y2="54" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="16" y1="74" x2="218" y2="74" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="16" y1="94" x2="218" y2="94" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="16" y1="114" x2="218" y2="114" stroke="#E2E8F0" strokeWidth="1" />

        <path
          d="M22 102 C52 96, 72 80, 102 82 C132 84, 152 62, 182 58 C196 56, 208 52, 214 48 L214 114 L22 114 Z"
          fill="url(#p360-orange-area)"
        />

        <rect x="24" y="78" width="10" height="36" rx="2" fill="#142B4A" fillOpacity="0.2" />
        <rect x="36" y="84" width="10" height="30" rx="2" fill="#142B4A" />

        <rect x="62" y="68" width="10" height="46" rx="2" fill="#142B4A" fillOpacity="0.2" />
        <rect x="74" y="72" width="10" height="42" rx="2" fill="#142B4A" />

        <rect x="100" y="62" width="10" height="52" rx="2" fill="#142B4A" fillOpacity="0.2" />
        <rect x="112" y="66" width="10" height="48" rx="2" fill="#142B4A" />

        <rect x="138" y="54" width="10" height="60" rx="2" fill="#142B4A" fillOpacity="0.2" />
        <rect x="150" y="56" width="10" height="58" rx="2" fill="#142B4A" />

        <rect x="176" y="48" width="10" height="66" rx="2" fill="#142B4A" fillOpacity="0.2" />
        <rect x="188" y="50" width="10" height="64" rx="2" fill="#F28C28" />

        <path
          d="M22 102 C52 96, 72 80, 102 82 C132 84, 152 62, 182 58 C196 56, 208 52, 214 48"
          stroke="#F28C28"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="102" cy="82" r="3" fill="#FFFFFF" stroke="#F28C28" strokeWidth="2" />
        <circle cx="182" cy="58" r="3" fill="#FFFFFF" stroke="#F28C28" strokeWidth="2" />
        <circle cx="214" cy="48" r="3.5" fill="#F28C28" />

        <text x="24" y="127" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">
          MON
        </text>
        <text x="64" y="127" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">
          TUE
        </text>
        <text x="102" y="127" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">
          WED
        </text>
        <text x="140" y="127" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">
          THU
        </text>
        <text x="178" y="127" fill="#142B4A" fontWeight="600" fontSize="8" fontFamily="JetBrains Mono, monospace">
          FRI
        </text>
      </g>

      <g transform="translate(24, 192)">
        <rect
          x="0"
          y="0"
          width="492"
          height="56"
          rx="10"
          fill="#142B4A"
        />

        <g transform="translate(14, 11)">
          <rect x="0" y="0" width="134" height="34" rx="7" fill="#FFFFFF" fillOpacity="0.1" />
          <rect x="8" y="8" width="18" height="18" rx="4" fill="#F28C28" />
          <text x="14" y="20.5" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            1
          </text>
          <text x="34" y="16" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            BOM &amp; Planning
          </text>
          <text x="34" y="27" fill="#CBD5E1" fontSize="7.5" fontFamily="DM Sans, sans-serif">
            Stock &amp; material check
          </text>
        </g>

        <path
          d="M155 28 H172 M168 24 L173 28 L168 32"
          stroke="#F28C28"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g transform="translate(179, 11)">
          <rect x="0" y="0" width="134" height="34" rx="7" fill="#FFFFFF" fillOpacity="0.1" />
          <rect x="8" y="8" width="18" height="18" rx="4" fill="#FFFFFF" fillOpacity="0.18" />
          <text x="14" y="20.5" fill="#FFFFFF" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            2
          </text>
          <text x="34" y="16" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            Work Orders
          </text>
          <text x="34" y="27" fill="#CBD5E1" fontSize="7.5" fontFamily="DM Sans, sans-serif">
            Shift &amp; output entries
          </text>
        </g>

        <path
          d="M320 28 H337 M333 24 L338 28 L333 32"
          stroke="#F28C28"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g transform="translate(344, 11)">
          <rect x="0" y="0" width="134" height="34" rx="7" fill="#FFFFFF" fillOpacity="0.1" />
          <rect x="8" y="8" width="18" height="18" rx="4" fill="#16A34A" />
          <path
            d="M13 17 L16 20 L21.5 14"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="34" y="16" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            Quality &amp; Release
          </text>
          <text x="34" y="27" fill="#CBD5E1" fontSize="7.5" fontFamily="DM Sans, sans-serif">
            Approved finished goods
          </text>
        </g>
      </g>
    </svg>
  </div>
);

export const LoginPage: React.FC = () => {
  const { data, currentUser, loginAsUser } = useAppState();
  const navigate = useNavigate();

  const activeUsers = useMemo(
    () => data.users.filter((u) => u.status === 'Active'),
    [data.users]
  );

  const [selectedUserId, setSelectedUserId] = useState<string>(
    activeUsers[0]?.id ?? 'usr-1'
  );
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);

  if (currentUser) {
    return <Navigate to="/dashboard" replace />;
  }

  const chosenUser =
    activeUsers.find((u) => u.id === selectedUserId) ?? activeUsers[0];
  const chosenPlant = chosenUser
    ? data.plants.find((p) => p.id === chosenUser.plantId)
    : undefined;
  const chosenCompany = chosenUser
    ? data.companies.find((c) => c.id === chosenUser.companyId)
    : undefined;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosenUser) return;
    loginAsUser(chosenUser.id);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#253449] flex flex-col lg:flex-row">
      {/* Left Branding Section — 55% width on desktop */}
      <section className="relative lg:w-[55%] bg-[#F5F7FA] border-b lg:border-b-0 lg:border-r border-slate-200/90 px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between gap-8 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full border border-[#142B4A]/8 bg-white/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-8 w-72 h-72 rounded-full border border-[#F28C28]/15"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <div className="relative w-10 h-10 rounded-xl bg-[#142B4A] text-white font-display font-bold text-base flex items-center justify-center shadow-sm">
              <span>P3</span>
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-sm bg-[#F28C28] border-2 border-[#F5F7FA]"
              />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-[#142B4A] leading-none">
                Production<span className="text-[#F28C28]">360</span>
              </div>
              <div className="text-xs text-[#253449]/70 mt-1">
                Manufacturing Operations ERP
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#253449]/70">
            <Lock className="w-3.5 h-3.5 text-[#142B4A]/60" aria-hidden="true" />
            <span>Demo Workspace</span>
            <span aria-hidden="true">·</span>
            <span>Client-Side State</span>
          </div>
        </div>

        {/* Hero Copy + Manufacturing Visual */}
        <div className="relative z-10 space-y-6 my-auto">
          <div className="space-y-3 max-w-xl">
            <h1 className="font-display text-3xl sm:text-4xl xl:text-[40px] font-bold text-[#142B4A] tracking-tight leading-[1.12] [text-wrap:balance]">
              Smart Production. Complete Control.
            </h1>
            <p className="text-[15px] sm:text-base text-[#253449]/80 leading-relaxed">
              Manage production planning, inventory, quality, and operations from one
              centralized platform.
            </p>
          </div>

          <ManufacturingIllustration />
        </div>

        {/* Three Feature Highlights */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-slate-200/90">
          {FEATURE_HIGHLIGHTS.map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(20,43,74,0.04)]">
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#142B4A] leading-snug">
                  {item.title}
                </div>
                <div className="text-xs text-[#253449]/75 mt-0.5 leading-snug">
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right Login Section — Clean, Uncluttered Focus */}
      <section className="lg:w-[45%] bg-white px-5 py-10 sm:px-10 sm:py-12 lg:px-12 flex items-center justify-center">
        <div className="w-full max-w-[430px] space-y-5">
          {/* Primary Login Card */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-[0_12px_36px_rgba(20,43,74,0.06)] space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#142B4A] tracking-tight">
                Welcome to Production360
              </h2>
              <p className="text-sm text-[#253449]/75 leading-relaxed">
                Select an employee profile below to enter your manufacturing workspace.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="demo-user-select"
                  className="block text-xs font-semibold text-[#142B4A] mb-2"
                >
                  Employee Profile
                </label>
                <div className="relative">
                  <select
                    id="demo-user-select"
                    value={chosenUser?.id ?? ''}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full h-11 pl-3.5 pr-9 text-sm bg-white border border-slate-300 rounded-xl text-[#142B4A] font-medium appearance-none focus:outline-none focus:ring-2 focus:ring-[#142B4A]/20 focus:border-[#142B4A] transition-colors cursor-pointer"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} — {u.role} ({u.employeeCode})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {chosenUser && (
                <div className="bg-[#F5F7FA] border border-slate-200/80 rounded-xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[#142B4A] text-white font-display font-semibold text-xs flex items-center justify-center shrink-0">
                        {chosenUser.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#142B4A] truncate text-[13px]">
                          {chosenUser.name}
                        </div>
                        <div className="text-[11px] text-[#253449]/70 truncate">
                          {chosenUser.role}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#142B4A]/75 bg-white border border-slate-200 px-2 py-0.5 rounded-md tabular-nums shrink-0">
                      {chosenUser.employeeCode}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/80 grid grid-cols-2 gap-3 text-[11px]">
                    <div className="min-w-0">
                      <span className="block text-[#253449]/60">Assigned Scope</span>
                      <span className="block font-medium text-[#142B4A] truncate mt-0.5">
                        {chosenPlant?.name ?? chosenCompany?.name ?? 'All Plants'}
                      </span>
                    </div>
                    <div className="min-w-0 text-right">
                      <span className="block text-[#253449]/60">Department</span>
                      <span className="block font-semibold text-[#F28C28] truncate mt-0.5">
                        {chosenUser.department}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!chosenUser}
                className="w-full h-11 px-5 rounded-xl bg-[#142B4A] hover:bg-[#1C3A63] active:bg-[#0F213A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28] focus-visible:ring-offset-2"
              >
                <span>Enter Production360</span>
                <ArrowRight className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />
              </button>
            </form>
          </div>

          {/* Compact Collapsible Quick Demo Access */}
          <div className="bg-[#F5F7FA]/80 border border-slate-200/90 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setQuickAccessOpen((prev) => !prev)}
              aria-expanded={quickAccessOpen}
              aria-controls="quick-demo-access-panel"
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F5F7FA] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#142B4A]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="w-4 h-4 text-[#F28C28] shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#142B4A]">
                  Quick Demo Access
                </span>
                <span className="text-[11px] text-[#253449]/65 hidden sm:inline">
                  · {ORDERED_ROLES.length} role profiles
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#253449]/75 shrink-0">
                <span>{quickAccessOpen ? 'Hide' : 'Explore'}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#142B4A]/70 transition-transform duration-200 ${
                    quickAccessOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </div>
            </button>

            {quickAccessOpen && (
              <div
                id="quick-demo-access-panel"
                className="border-t border-slate-200/80 bg-white divide-y divide-slate-100"
              >
                {ORDERED_ROLES.map((role) => {
                  const sampleUser = activeUsers.find((u) => u.role === role);
                  if (!sampleUser) return null;
                  const isSelected = chosenUser?.id === sampleUser.id;

                  return (
                    <div
                      key={role}
                      className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
                        isSelected ? 'bg-[#F5F7FA]' : 'hover:bg-[#F5F7FA]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedUserId(sampleUser.id)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left py-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] rounded-md"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#142B4A] text-[#F28C28]'
                              : 'bg-[#F5F7FA] text-[#142B4A]'
                          }`}
                        >
                          {ROLE_ICON_MAP[role]}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-[#142B4A] truncate">
                            {ROLE_SHORT_LABEL[role]}
                          </span>
                          <span className="block text-[11px] text-[#253449]/70 truncate">
                            {sampleUser.name} · {sampleUser.employeeCode}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId(sampleUser.id);
                          loginAsUser(sampleUser.id);
                          navigate('/dashboard');
                        }}
                        title={`Sign in directly as ${sampleUser.name} (${role})`}
                        aria-label={`Sign in directly as ${sampleUser.name} (${role})`}
                        className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-[#142B4A] hover:bg-[#142B4A] hover:text-white inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
                      >
                        <span>Enter</span>
                        <ArrowRight className="w-3 h-3 text-[#F28C28]" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

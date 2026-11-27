import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { canAccessModule } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { ModuleId, UserRole } from '../../types';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { StatusBadge } from '../ui/StatusBadge';

interface DemoGuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface DemoStage {
  id: string;
  stageLabel: string;
  title: string;
  actor: string;
  actorRole: UserRole;
  targetModule: ModuleId;
  targetPath: string;
  targetName: string;
  summary: string;
  steps: string[];
  outcome: string;
}

const DEMO_STAGES: DemoStage[] = [
  {
    id: 'stage-1',
    stageLabel: 'Stage 1',
    title: 'Company, Plant & User Governance',
    actor: 'Rajesh Kulkarni',
    actorRole: UserRole.SUPER_ADMIN,
    targetModule: 'company-plants',
    targetPath: '/companies-plants',
    targetName: 'Company & Plants',
    summary:
      'Establish organization hierarchy, plant workforce structure, and strict single-role access control.',
    steps: [
      'Review Bharat Precision Components Pvt. Ltd. (BPC-IN) and Indore Plant (IND-P1).',
      'Open Users (/users) to verify unique Super Admin protection and role-scoped employees.',
      'Use TopNav Switch Demo Role (Super Admin only) to demonstrate instant persona switching.',
    ],
    outcome: 'Multi-plant hierarchy and RBAC governance verified.',
  },
  {
    id: 'stage-2',
    stageLabel: 'Stage 2',
    title: 'Product & BOM Setup (10 HP Induction Motor)',
    actor: 'Ananya Deshmukh',
    actorRole: UserRole.PRODUCTION_MANAGER,
    targetModule: 'products',
    targetPath: '/products',
    targetName: 'Products & BOMs',
    summary:
      'Create the 10 HP Industrial Induction Motor and attach a multi-material Bill of Materials.',
    steps: [
      'Click Create Product to add MOT-10HP-01 (10 HP Industrial Induction Motor, Electric Motors, IND-P1).',
      'Open Create BOM and link Copper Winding Wire (8 kg/unit), Cast Iron Housing (1 No/unit), and Ball Bearing (2 Nos/unit).',
      'Save Active BOM v1.0 so Production Planning can auto-compute material demand.',
    ],
    outcome: 'Active BOM drives automated shortage detection in Planning.',
  },
  {
    id: 'stage-3',
    stageLabel: 'Stage 3',
    title: 'Production Plan & Shortage Detection',
    actor: 'Ananya Deshmukh',
    actorRole: UserRole.PRODUCTION_MANAGER,
    targetModule: 'production-planning',
    targetPath: '/production-planning',
    targetName: 'Production Planning',
    summary:
      'Schedule a 10-unit production run and verify automated BOM stock readiness.',
    steps: [
      'Create a Production Plan for 10 units of MOT-10HP-01.',
      'Review BOM Material Requirements: if Copper Winding Wire (RM-CU-18) is below required qty, Shortage is flagged automatically.',
      'Submit Material Request or escalate to Store & Procurement for GRN receipt.',
    ],
    outcome: 'Material shortage detected before releasing floor work orders.',
  },
  {
    id: 'stage-4',
    stageLabel: 'Stage 4',
    title: 'GRN Stock Receipt, Partial Approval & Issuance',
    actor: 'Suresh Patel',
    actorRole: UserRole.STORE_PROCUREMENT_MANAGER,
    targetModule: 'requests',
    targetPath: '/requests',
    targetName: 'Requests & Approvals',
    summary:
      'Receive supplier stock via GRN and demonstrate partial approval separated from inventory issuance.',
    steps: [
      'In Raw Materials & Inventory, post Receipt (GRN) for Copper Winding Wire to clear plan shortage.',
      'In Requests & Approvals, open a Material Request (e.g., 50 kg) and click Partially Approve -> enter 40 kg + remarks.',
      'Confirm approvedQty = 40 kg (stock unchanged until issued), then use Issue Approved Material for controlled issue.',
    ],
    outcome: 'Approval and physical stock deduction remain strictly separated.',
  },
  {
    id: 'stage-5',
    stageLabel: 'Stage 5',
    title: 'Work Order Release & Shift Allocation',
    actor: 'Vikram Singh Chouhan',
    actorRole: UserRole.SUPERVISOR,
    targetModule: 'work-orders',
    targetPath: '/work-orders',
    targetName: 'Work Orders & Shifts',
    summary:
      'Release the Work Order to Morning Shift A and assign Mahesh Yadav to execute.',
    steps: [
      'Production Manager creates Work Order from the ready Production Plan.',
      'Supervisor verifies Shift A (SHF-IND-A, 06:00 AM – 02:00 PM) operator allocation in Shift Management.',
      'Set Work Order status to In Progress so operators can log shift output.',
    ],
    outcome: 'Assigned Work Order appears immediately on Operator Dashboard.',
  },
  {
    id: 'stage-6',
    stageLabel: 'Stage 6',
    title: 'Operator Production Entry & Floor Sync',
    actor: 'Mahesh Yadav',
    actorRole: UserRole.OPERATOR,
    targetModule: 'production-entries',
    targetPath: '/production-entries',
    targetName: 'Production Entry',
    summary:
      'Log today’s shift output (Produced 10 = Good 9 + Rejected 1) and verify real-time cross-role sync.',
    steps: [
      'Select the active Work Order, Morning Shift A, and today’s local date.',
      'Enter Produced = 10, Good = 9, Rejected = 1 (reconciliation check turns green) and submit.',
      'Verify the new PE record appears immediately in Operator history, Supervisor review queue, and QA awaiting queue.',
    ],
    outcome: 'Work Order progress updates and 9 Good units queue for QA inspection.',
  },
  {
    id: 'stage-7',
    stageLabel: 'Stage 7',
    title: 'Quality Inspection & Auto-Release to Finished Goods',
    actor: 'Kavita Joshi',
    actorRole: UserRole.QUALITY_MANAGER,
    targetModule: 'quality',
    targetPath: '/quality',
    targetName: 'Quality Assurance',
    summary:
      'Inspect the 9 good units with a 6 Passed / 2 Rework / 1 Rejected split and release approved stock.',
    steps: [
      'Open Pending Inspections -> click Inspect Batch on Mahesh’s new Production Entry.',
      'Enter Inspected = 9, Passed = 6, Rework = 2, Rejected = 1 (auto-suggests Partially Passed), fill defect notes, and submit.',
      'Navigate to Finished Goods (/finished-goods) to see 6 Available Released units and 2 Held / 1 Rejected excluded automatically.',
    ],
    outcome: 'Quality-gated Finished Goods ledger updates automatically without manual release.',
  },
  {
    id: 'stage-8',
    stageLabel: 'Stage 8',
    title: 'Executive Analytics & CSV Export',
    actor: 'All Authorized Managers',
    actorRole: UserRole.PRODUCTION_MANAGER,
    targetModule: 'reports',
    targetPath: '/reports',
    targetName: 'Reports & Analytics',
    summary:
      'Inspect 11 executive KPIs, 15 operational reports, 3 synced charts, and download CSV.',
    steps: [
      'Filter Reports & Analytics by Indore Plant (IND-P1) and inspect live Achievement % and Quality Pass %.',
      'Switch between Production Summary, Material Shortage, and Quality Rejection Trend reports.',
      'Click Export Active Report CSV to download UTF-8 formatted stakeholder data.',
    ],
    outcome: 'End-to-end operational traceability verified in exported reports.',
  },
];

export const DemoGuideDrawer: React.FC<DemoGuideDrawerProps> = ({ open, onClose }) => {
  const { currentUser } = useAppState();
  const navigate = useNavigate();
  const [completedStages, setCompletedStages] = useState<Record<string, boolean>>({});

  if (!currentUser) return null;

  const toggleStage = (id: string) => {
    setCompletedStages((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = DEMO_STAGES.filter((s) => completedStages[s.id]).length;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Stakeholder Demo Walkthrough"
      subtitle="8-stage end-to-end manufacturing flow · Production360"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {completedCount} / {DEMO_STAGES.length} stages checked
          </span>
          <div className="flex items-center gap-2">
            {completedCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCompletedStages({})}
              >
                Clear Checklist
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-[#F5F7FA] border border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#142B4A]">
              <BookOpen className="w-4 h-4 text-[#F28C28]" aria-hidden="true" />
              <span>Scenario: 10 HP Industrial Induction Motor</span>
            </div>
            <StatusBadge status="Active" showIcon={false} />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Follow the stages below during a live stakeholder walkthrough. Signed in as{' '}
            <strong className="text-[#142B4A]">{currentUser.name}</strong> ({currentUser.role}).
            {currentUser.role === UserRole.SUPER_ADMIN ? (
              <span>
                {' '}
                Use the <UserCheck className="inline w-3.5 h-3.5 text-[#F28C28]" /> icon in the
                top bar to switch demo roles between stages.
              </span>
            ) : (
              <span>
                {' '}
                Role switching is restricted to Super Admin; use Logout in your profile menu to
                sign in as another employee.
              </span>
            )}
          </p>
        </div>

        <div className="space-y-3">
          {DEMO_STAGES.map((stage) => {
            const done = Boolean(completedStages[stage.id]);
            const canOpenTarget = canAccessModule(currentUser.role, stage.targetModule);
            const isCurrentActor = currentUser.role === stage.actorRole;

            return (
              <div
                key={stage.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  done
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : isCurrentActor
                    ? 'bg-white border-[#142B4A]/30 shadow-xs'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#142B4A] text-white">
                        {stage.stageLabel}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {stage.actor} · {stage.actorRole}
                      </span>
                      {isCurrentActor && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F28C28]/15 text-[#B45309]">
                          Your Role
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs font-semibold text-[#142B4A] mt-1.5">
                      {stage.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleStage(stage.id)}
                    aria-label={`Mark ${stage.stageLabel} complete`}
                    className={`p-1 rounded-md transition-colors shrink-0 cursor-pointer ${
                      done
                        ? 'text-emerald-600 bg-emerald-100 hover:bg-emerald-200'
                        : 'text-slate-400 hover:text-[#142B4A] hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{stage.summary}</p>

                <ol className="mt-2.5 space-y-1 text-[11px] text-slate-700 list-decimal list-inside">
                  {stage.steps.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1 min-w-0 truncate">
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{stage.outcome}</span>
                  </span>

                  {canOpenTarget ? (
                    <button
                      type="button"
                      onClick={() => {
                        navigate(stage.targetPath);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#142B4A] hover:text-[#F28C28] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open {stage.targetName}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span
                      title={`Requires ${stage.actorRole} or permitted role`}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap shrink-0"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Role Scoped</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#142B4A] shrink-0 mt-0.5" />
          <div>
            <strong>Demo Environment Note:</strong> All operational changes persist in browser{' '}
            <code className="font-mono text-[10px] bg-white px-1 py-0.5 rounded border border-slate-200">
              localStorage
            </code>
            . Use <strong>Profile Menu -&gt; Reset Demo Data</strong> after presenting to restore
            clean seed records.
          </div>
        </div>
      </div>
    </Drawer>
  );
};

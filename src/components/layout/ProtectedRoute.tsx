import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { ALL_MODULES, canAccessModule } from '../../config/roles';
import { useAppState } from '../../context/AppStateContext';
import { ModuleId } from '../../types';
import { Button } from '../ui/Button';

interface ProtectedRouteProps {
  moduleId: ModuleId;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  moduleId,
  children,
}) => {
  const { currentUser } = useAppState();
  const navigate = useNavigate();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccessModule(currentUser.role, moduleId)) {
    const mod = ALL_MODULES.find((m) => m.id === moduleId);
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto mt-10 text-center">
        <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          Access Restricted for Your Role
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Signed-in role <span className="font-semibold text-slate-900">{currentUser.role}</span> does not have permission to open{' '}
          <span className="font-semibold text-slate-900">{mod?.label ?? moduleId}</span>.
          Direct URL access is blocked by frontend role-based access control.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button
            variant="primary"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/dashboard')}
          >
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

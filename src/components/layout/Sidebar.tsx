import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaceSession } from '@/hooks/useWorkspaceSession';
import { APP_ROUTES, NAV_GROUPS } from '@/services/navigationService';
import { Badge } from '@/components/common';
import { RouteIcon } from './RouteIcon';

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useWorkspaceSession();
  const { hasRole } = useAuth();

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-panel border-r border-border">
      <div className="flex h-14 items-center justify-between border-b border-border px-3.5 shrink-0">
        <NavLink
          to="/"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-positive/15 border border-positive/40 text-positive font-bold text-sm tracking-tight">
            LX
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-wider text-text-primary">LANDX</span>
                <span className="rounded bg-panel-elevated px-1.5 py-0.5 text-[9px] font-semibold text-positive border border-border">
                  KURLA PILOT
                </span>
              </div>
              <p className="text-[10px] text-text-muted truncate">MMR Market Intelligence</p>
            </div>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-text-secondary hover:bg-panel-elevated hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex rounded-md p-1.5 text-text-secondary hover:bg-panel-elevated hover:text-text-primary"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <nav aria-label="Primary terminal navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {NAV_GROUPS.map((groupName) => {
          const items = APP_ROUTES.filter((item) => item.group === groupName);
          return (
            <div key={groupName}>
              {!collapsed || isMobile ? (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  {groupName}
                </p>
              ) : (
                <div className="mx-auto my-2 h-px w-6 bg-border" />
              )}

              <ul className="space-y-0.5">
                {items.map((route) => {
                  const locked =
                    (route.id === 'owner-portal' && !hasRole('owner') && !hasRole('builder') && !hasRole('admin')) ||
                    (route.id === 'builder-portal' && !hasRole('builder') && !hasRole('admin')) ||
                    (route.id === 'admin-dashboard' && !hasRole('admin'));
                  return (
                    <li key={route.id}>
                      <NavLink
                        to={route.navPath}
                        end={route.path === '/'}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={collapsed && !isMobile ? route.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors',
                            isActive
                              ? 'bg-positive/15 text-positive border border-positive/30'
                              : 'text-text-secondary hover:bg-panel-elevated hover:text-text-primary border border-transparent',
                            collapsed && !isMobile && 'justify-center px-0'
                          )
                        }
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <RouteIcon name={route.iconName} />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">{route.label}</span>
                          )}
                        </span>
                        {(!collapsed || isMobile) && locked ? (
                          <Lock className="h-3 w-3 text-text-muted shrink-0" aria-hidden="true" />
                        ) : null}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 shrink-0">
        {!collapsed || isMobile ? (
          <div className="rounded-lg border border-border bg-canvas/70 p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-text-secondary">Active Role</span>
              <Badge variant={user.activeRole === 'admin' ? 'negative' : 'info'}>
                {user.activeRole}
              </Badge>
            </div>
            <p className="text-[10px] text-text-muted leading-snug truncate">
              {user.displayName} • {user.isAuthenticated ? 'Authenticated' : 'Guest Session'}
            </p>
          </div>
        ) : (
          <div
            title={`Active Role: ${user.activeRole}`}
            className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas/70 text-[10px] font-semibold text-info"
          >
            {user.activeRole.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-[width] duration-200 ease-out',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-dropdown">
            {navContent(true)}
          </div>
        </div>
      ) : null}
    </>
  );
}

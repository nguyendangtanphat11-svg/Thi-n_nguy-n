import { WorkspaceShell, type WorkspaceProps } from './WorkspaceShell';

export function AdminLayout(props: WorkspaceProps) {
  return <WorkspaceShell {...props} title="Quản trị" />;
}

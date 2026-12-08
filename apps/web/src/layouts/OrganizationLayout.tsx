import { Dropdown, Icon } from '../components/ui';
import { WorkspaceShell, type WorkspaceProps } from './WorkspaceShell';

export interface LayoutOrganization { id: string; name: string }
export interface OrganizationLayoutProps extends WorkspaceProps {
  organization?: LayoutOrganization;
  organizations?: readonly LayoutOrganization[];
  onOrganizationChange?: (id: string) => void;
}
export function OrganizationLayout({ organization, organizations = [], onOrganizationChange, ...props }: OrganizationLayoutProps) {
  const canSwitch = onOrganizationChange && organizations.some(org => org.id !== organization?.id);
  const context = organization && <div className="ly-org">
    <span className="ly-org-mark"><Icon name="groups" size="lg" /></span>
    {canSwitch ? <Dropdown label={organization.name} items={organizations.map(org => ({
      id: org.id, label: org.name, disabled: org.id === organization.id, onSelect: () => onOrganizationChange(org.id),
    }))} /> : <strong>{organization.name}</strong>}
  </div>;
  return <WorkspaceShell {...props} title="Tổ chức" context={context} mobileMenu />;
}

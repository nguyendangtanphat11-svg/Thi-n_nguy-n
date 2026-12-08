export const iconNames = [
  'add_circle',
  'arrow_back',
  'arrow_downward',
  'arrow_forward',
  'arrow_upward',
  'attachment',
  'campaign',
  'chat_bubble',
  'check',
  'check_circle',
  'chevron_left',
  'chevron_right',
  'close',
  'cloud_off',
  'delete',
  'download',
  'emergency',
  'error',
  'expand_more',
  'folder_open',
  'groups',
  'help',
  'info',
  'inventory_2',
  'location_on',
  'lock',
  'map',
  'more_horiz',
  'notifications',
  'palette',
  'person',
  'refresh',
  'schedule',
  'search',
  'shield',
  'sort',
  'upload_file',
  'verified',
  'verified_user',
  'visibility',
  'visibility_off',
  'volunteer_activism',
  'warning',
] as const;

export type IconName = (typeof iconNames)[number];

export function Icon({ name, size = 'md', label }: {
  name: IconName;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}) {
  return <span className="community-icon" style={{ fontSize: `var(--icon-${size})` }}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{name}</span>;
}

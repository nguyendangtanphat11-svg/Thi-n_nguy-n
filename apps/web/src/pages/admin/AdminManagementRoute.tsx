import {AdminCenterLayout} from '../../layouts/AdminCenterLayout';
import {allows} from '../../routes/access-policy';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import ForbiddenPage from '../errors/ForbiddenPage';

import {
  AdminGroupsDirectory
} from './AdminGroupManagement';

import {
  AdminAidDirectory
} from './AdminAidManagement';

import {
  AdminAidMonitor
} from './AdminAidMonitor';

import {
  AdminOrganizationDirectory
} from './AdminOrganizationManagement';

import {
  AdminCatalogManagement
} from './AdminCatalogManagement';

export default function AdminManagementRoute({
  match,auth
}:{
  match:RouteMatch;
  auth:AuthState;
}){

  if(
    auth.status!=='authenticated'||
    !allows(match,auth)
  ){
    return <ForbiddenPage/>;
  }

  const scope=auth.sessionId;

  const content=(()=>{
    switch(match.id){

      case 'adminGroupsManagement':
        return <AdminGroupsDirectory scope={scope}/>;

      case 'adminAidSupport':
        return <AdminAidDirectory
          scope={scope}
          kind="support"
        />;

      case 'adminAidResources':
        return <AdminAidDirectory
          scope={scope}
          kind="resources"
        />;

      case 'adminAidActivity':
        return <AdminAidMonitor scope={scope}/>;

      case 'adminOrganizationDirectory':
        return <AdminOrganizationDirectory
          scope={scope}
          kind="organizations"
        />;

      case 'adminCampaignDirectory':
        return <AdminOrganizationDirectory
          scope={scope}
          kind="campaigns"
        />;

      case 'adminCatalogManagement':
        return <AdminCatalogManagement scope={scope}/>;

      default:
        return <ForbiddenPage/>;
    }
  })();

  return <AdminCenterLayout match={match} auth={auth}>
    <div key={scope+':'+match.id} className="ccw-stack">
      {content}
    </div>
  </AdminCenterLayout>;
}
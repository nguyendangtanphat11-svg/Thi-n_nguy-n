import type {JSX} from 'react';
import type {AuthState} from '../../routes/auth-state';
import type {RouteMatch} from '../../routes/match-route';
import OrganizationCenterPage from '../../pages/organizations/OrganizationCenterPage';
import OrganizationMembershipPage from '../../pages/organizations/OrganizationMembershipPage';
import CampaignManagementPage from '../../pages/organizations/CampaignManagementPage';
import CampaignRegistrationPage from '../../pages/organizations/CampaignRegistrationPage';
import OrganizationResourcesPage from '../../pages/organizations/OrganizationResourcesPage';
import CampaignProgressPage from '../../pages/organizations/CampaignProgressPage';
import OrganizationDashboardPage from '../../pages/organizations/OrganizationDashboardPage';
import {canShowOrganizationNavigation,findOrganizationRoute} from './organization-navigation';
import type {OrganizationPath} from './organization-navigation';
import './organization-navigation.css';

type PageProps={match:RouteMatch;auth:AuthState};
export const organizationPageByPath={
 '/organizations':OrganizationCenterPage,
 '/organization-memberships':OrganizationMembershipPage,
 '/campaigns':CampaignManagementPage,
 '/campaign-registrations':CampaignRegistrationPage,
 '/organization-resources':OrganizationResourcesPage,
 '/campaign-progress':CampaignProgressPage,
 '/organization-dashboard':OrganizationDashboardPage,
} satisfies Record<OrganizationPath,(props:PageProps)=>JSX.Element|null>;
// Register these paths with the existing protected route registry first.
// Pages already contain WorkspaceFrame; do not nest another one around them.
export function OrganizationRoutePage({match,auth}:PageProps){
 if(!canShowOrganizationNavigation(auth))return null;
 const route=findOrganizationRoute(match.pathname);
 if(!route)return null;
 const Page=organizationPageByPath[route.path];
 return <Page key={route.path} match={match} auth={auth}/>;
}

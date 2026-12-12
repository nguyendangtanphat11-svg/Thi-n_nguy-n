// ORG-SIMPLE.01-FIX

import type {AuthState}
  from '../../routes/auth-state';

import {
  adminOrganizationRoute,
  canShowOrganizationNavigation,
  canShowAdminOrganizationNavigation
} from './organization-navigation';

import './organization-navigation.css';

type Props={
  auth:AuthState;
  pathname:string;
  navigate:(path:string)=>void;
};

const items=[
  {
    path:'/organizations',
    label:'Tổ chức'
  },
  {
    path:'/campaigns',
    label:'Chiến dịch'
  }
] as const;

export function OrganizationNavigation({
  auth,
  pathname,
  navigate
}:Props){

  // Marketplace pages render their own navigation; preserve management/admin routes.
  if(/^\/(organizations|campaigns)(?:\/[^/]+)?\/?$/.test(pathname.split(/[?#]/)[0]??''))return null;
  if(!canShowOrganizationNavigation(auth)){
    return null;
  }

  return <nav
    className="ccorg-nav ccorg-compact ccorg-simple"
    aria-label="Tổ chức và chiến dịch">

    <div className="ccorg-compact-main">

      {items.map(item=>

        <button

          key={item.path}

          type="button"

          aria-current={
            pathname===item.path||
            pathname.startsWith(item.path+'/')
              ?'page'
              :undefined
          }

          onClick={()=>navigate(item.path)}>

          {item.label}

        </button>

      )}

    </div>

  </nav>;

}

export function AdminOrganizationNavigation({
  auth,
  pathname,
  navigate
}:Props){

  if(!canShowAdminOrganizationNavigation(auth)){
    return null;
  }

  return <nav
    className="ccorg-nav"
    aria-label="Xác minh tổ chức">

    <div className="ccorg-nav-items">

      <button
        type="button"
        aria-current={
          pathname===adminOrganizationRoute.path
            ?'page'
            :undefined
        }
        onClick={()=>navigate(
          adminOrganizationRoute.path
        )}>

        {adminOrganizationRoute.label}

      </button>

    </div>

  </nav>;

}

import { HomeLanding } from './HomeLanding';

import { SharedHeader } from '../../layouts/SharedHeader';
import { SharedFooter } from '../../layouts/SharedFooter';
import { useAuth } from '../../hooks/useAuth';


import './home-page.css';










export function HomePage() {
  const { auth } = useAuth();





  return <div className="cc-home">
    <a className="cc-home-skip" href="#cc-home-main">Đến nội dung chính</a>
    <SharedHeader auth={auth} address="/"/>
    <main id="cc-home-main" tabIndex={-1}>
      <HomeLanding />
    </main>
    <SharedFooter auth={auth}/>
  </div>;
}

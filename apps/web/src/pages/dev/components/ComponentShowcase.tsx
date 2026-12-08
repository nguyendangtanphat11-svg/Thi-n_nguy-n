import { useEffect } from 'react';
import { DevNavigation } from '../DevNavigation';
import { Icon } from '../../../components/ui';
import { CommonExamples, DataExamples, NavigationExamples } from './CollectionExamples';
import { FeedbackExamples } from './FeedbackExamples';
import { FormExamples } from './FormExamples';
import { UiExamples } from './UiExamples';
import '../design-system.css';

const groups = [
  { id: 'ui', title: 'Giao diện', render: UiExamples },
  { id: 'forms', title: 'Biểu mẫu', render: FormExamples },
  { id: 'feedback', title: 'Phản hồi', render: FeedbackExamples },
  { id: 'navigation', title: 'Điều hướng', render: NavigationExamples },
  { id: 'data', title: 'Hiển thị dữ liệu', render: DataExamples },
  { id: 'common', title: 'Thao tác chung', render: CommonExamples },
];

export default function ComponentShowcase() {
  useEffect(() => {
    const original = document.title;
    document.title = 'Thư viện thành phần | Community Connect';
    return () => { document.title = original; };
  }, []);
  return <div className="ds"><a className="ds-skip" href="#library">Đến thư viện thành phần</a>
    <header className="ds-header"><div className="ds-wrap flex flex-wrap items-center gap-x-3">
      <span className="ds-mark"><Icon name="volunteer_activism" size="lg" /></span><a href="/" className="font-bold text-primary-dark">Community Connect</a>
      <DevNavigation />
    </div></header>
    <div className="ds-wrap ds-layout"><nav aria-label="Nhóm thành phần" className="ds-nav"><p className="text-label text-text-muted">Trong thư viện</p>
      <ul>{groups.map(group => <li key={group.id}><a href={'#' + group.id}>{group.title}</a></li>)}</ul></nav>
      <main id="library" tabIndex={-1} className="min-w-0"><div className="ds-intro"><p className="text-label text-primary">Community Connect · V1.2</p>
        <h1>Thư viện thành phần</h1><p className="text-body-lg text-text-secondary">Thử 36 thành phần dùng chung với dữ liệu mẫu và các trạng thái tương tác.</p></div>
        {groups.map(({ id, title, render: Samples }) => <section key={id} id={id}><h2>{title}</h2><div className="grid gap-4 tablet:grid-cols-2"><Samples /></div></section>)}
      </main></div></div>;
}

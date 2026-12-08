import { ErrorState } from '../../components/feedback';
export default function ForbiddenPage() {
  return <main className="mx-auto max-w-xl p-6"><h1 className="text-h3">403 · Truy cập bị từ chối</h1>
    <ErrorState title="Chưa đủ điều kiện truy cập" description="Phiên, quyền hoặc phạm vi truy cập chưa được xác nhận." />
    <a className="cc-link" href="/">Về trang chủ</a></main>;
}

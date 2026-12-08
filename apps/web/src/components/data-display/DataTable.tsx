import type { Key, ReactNode } from 'react';
import { Loading, ErrorState, EmptyState } from '../feedback';
import { Icon } from '../ui';

export interface Column<T> { id: string; header: string; cell: (row: T) => ReactNode; sortable?: boolean }
export interface TableSort { column: string; direction: 'ascending' | 'descending' }
export interface DataTableProps<T> {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => Key;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  sort?: TableSort;
  onSort?: (sort: TableSort) => void;
}
export function DataTable<T>({ caption, columns, rows, rowKey, loading, error, onRetry, sort, onSort }: DataTableProps<T>) {
  const state = error ? <ErrorState description={error} onRetry={onRetry} />
    : loading ? <Loading /> : !rows.length ? <EmptyState /> : null;
  return <div role="region" aria-label={caption} tabIndex={0} className="cc-table-scroll">
    <table className="cc-table"><caption>{caption}</caption>
      <thead><tr>{columns.map(col => <th key={col.id} scope="col" aria-sort={sort?.column === col.id ? sort.direction : undefined}>
        {col.sortable && onSort ? <button type="button" onClick={() => onSort({ column: col.id,
          direction: sort?.column === col.id && sort.direction === 'ascending' ? 'descending' : 'ascending' })}>
          {col.header}<Icon size="sm" name={sort?.column !== col.id ? 'sort' : sort.direction === 'ascending' ? 'arrow_upward' : 'arrow_downward'} />
        </button> : col.header}
      </th>)}</tr></thead>
      <tbody>{state ? <tr><td colSpan={columns.length || 1}>{state}</td></tr> : rows.map(row =>
        <tr key={rowKey(row)}>{columns.map(col => <td key={col.id}>{col.cell(row)}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

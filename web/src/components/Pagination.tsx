import type { usePagination } from "../hooks";

type Props = Pick<ReturnType<typeof usePagination>, "page" | "pageCount" | "setPage" | "from" | "to" | "total">;

/** "Showing 11-20 of 32" with Previous / page numbers / Next. Hidden when everything fits on one page. */
export function Pagination({ page, pageCount, setPage, from, to, total }: Props) {
  if (pageCount <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <span className="muted">
        Showing {from}-{to} of {total}
      </span>
      <div className="pages">
        <button className="page" disabled={page === 1} onClick={() => setPage(page - 1)}>‹ Previous</button>
        {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
          <button key={number} className={`page ${number === page ? "active" : ""}`} aria-current={number === page} onClick={() => setPage(number)}>
            {number}
          </button>
        ))}
        <button className="page" disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next ›</button>
      </div>
    </nav>
  );
}

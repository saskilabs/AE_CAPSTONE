import Button from '../atoms/Button.jsx';

export default function LoadMoreFooter({
  shownCount,
  totalCount,
  itemLabel = 'item',
  onLoadMore,
  className = '',
}) {
  const remaining = Math.max(0, totalCount - shownCount);
  if (remaining === 0) return null;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`.trim()}>
      <p className="text-xs text-[#6B5E54] tabular-nums">
        Menampilkan {shownCount} dari {totalCount} {itemLabel}
      </p>
      <Button variant="outline" size="sm" onClick={onLoadMore}>
        Muat Lebih Banyak ({remaining} tersisa)
      </Button>
    </div>
  );
}

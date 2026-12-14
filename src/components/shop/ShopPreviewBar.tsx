/** Shown only to a preview browser while the shop is hidden from the public. */
export function ShopPreviewBar() {
  return (
    <div className="shop-preview-bar" role="status">
      <span>Preview — the shop is hidden from visitors.</span>
      {/* plain <a>: a prefetching <Link> would hit the exit route and drop the preview cookie */}
      <a href="/api/shop/preview?exit=1">Exit preview</a>
    </div>
  );
}

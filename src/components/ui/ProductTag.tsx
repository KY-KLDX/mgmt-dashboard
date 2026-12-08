import { PRODUCTS, type Product } from '../../data/types';

/** Product pill. Colours come from the validated categorical (fee) palette, never status colours. Text stays ink for contrast. */
export function ProductTag({ product }: { product: Product }) {
  const c = `var(--fee-${PRODUCTS.indexOf(product) + 1})`;
  return (
    <span data-testid="product-tag" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-medium text-ink"
      style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, borderColor: `color-mix(in srgb, ${c} 40%, transparent)` }}>
      <span className="h-2 w-2 rounded-full" style={{ background: c }} aria-hidden />{product}
    </span>
  );
}

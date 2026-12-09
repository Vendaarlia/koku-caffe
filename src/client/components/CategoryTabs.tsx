import type { MenuCategory } from "../lib/api";

type CategoryTabsProps = {
  categories: MenuCategory[];
  activeSlug: string;
};

function scrollToCategory(slug: string) {
  const element = document.getElementById(`category-${slug}`);
  if (!element) return;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  element.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

export function CategoryTabs({ categories, activeSlug }: CategoryTabsProps) {
  return (
    <nav
      aria-label="Kategori menu"
      className="mx-auto max-w-[480px] px-4 pb-3"
    >
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map((category) => {
          const active = category.slug === activeSlug;

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => scrollToCategory(category.slug)}
              aria-current={active ? "true" : undefined}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-washi focus-visible:outline-none ${
                active
                  ? "border-ink bg-ink text-washi"
                  : "border-warm-border bg-surface text-muted hover:border-ink/30 hover:text-ink"
              }`}
            >
              {category.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

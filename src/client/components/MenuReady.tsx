import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { MenuResponse } from "../lib/api";
import { fetchMenuAvailability } from "../lib/api";
import { CategoryTabs } from "../components/CategoryTabs";
import { MenuCard } from "../components/MenuCard";
import { MenuHeader } from "../components/MenuHeader";
import { useScrollSpy } from "../lib/useScrollSpy";
import { MENU_AVAILABILITY_POLL_MS } from "../../shared/constants";

/** Tinggi header + tab sticky; dipakai untuk scroll-spy dan scroll-margin. */
const STICKY_OFFSET = 136;

type MenuReadyProps = {
  menu: MenuResponse;
};

function MenuReady({ menu }: MenuReadyProps) {
  const availabilityQuery = useQuery({
    queryKey: ["menu-availability", menu.table.qrToken],
    queryFn: () => fetchMenuAvailability(menu.table.qrToken),
    refetchInterval: MENU_AVAILABILITY_POLL_MS,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  const items = useMemo(() => {
    const availability = new Map(
      (availabilityQuery.data?.items ?? []).map((item) => [
        item.id,
        item.isAvailable,
      ]),
    );

    return menu.items.map((item) =>
      availability.has(item.id)
        ? { ...item, isAvailable: availability.get(item.id) === true }
        : item,
    );
  }, [menu.items, availabilityQuery.data]);

  const groups = useMemo(
    () =>
      menu.categories
        .map((category) => ({
          category,
          items: items.filter((item) => item.categoryId === category.id),
        }))
        .filter((group) => group.items.length > 0),
    [menu.categories, items],
  );

  const activeSlug = useScrollSpy(
    groups.map((group) => group.category.slug),
    STICKY_OFFSET,
  );

  const disconnected =
    availabilityQuery.isError || availabilityQuery.isRefetchError;

  return (
    <div className="min-h-dvh bg-washi">
      <MenuHeader tableNumber={menu.table.tableNumber}>
        <CategoryTabs
          categories={groups.map((group) => group.category)}
          activeSlug={activeSlug}
        />
      </MenuHeader>

      <main className="mx-auto max-w-[480px] px-4 pt-4 pb-24">
        {disconnected ? (
          <p
            role="status"
            className="mb-3 rounded-xl border border-amber-warning/30 bg-[#FBF3E3] px-3 py-2 text-center text-xs font-medium text-[#7A5518]"
          >
            Koneksi terputus, mencoba lagi…
          </p>
        ) : null}

        {groups.map((group) => (
          <section
            key={group.category.id}
            id={`category-${group.category.slug}`}
            aria-labelledby={`heading-${group.category.slug}`}
            className="scroll-mt-[136px] pb-6 last:pb-0"
          >
            <h2
              id={`heading-${group.category.slug}`}
              className="mb-3 text-lg font-bold tracking-tight text-ink"
            >
              {group.category.name}
            </h2>

            <div className="space-y-3">
              {group.items.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  categorySlug={group.category.slug}
                />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}

export default MenuReady;

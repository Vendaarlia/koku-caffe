import { useEffect, useState } from "react";

/**
 * Menentukan tab kategori aktif berdasarkan posisi section terhadap
 * header + tab yang sticky.
 */
export function useScrollSpy(slugs: string[], offset = 136): string {
  const slugKey = slugs.join("|");
  const [active, setActive] = useState(slugs[0] ?? "");

  // Jika daftar kategori berubah (mis. setelah refetch), jangan tampilkan
  // slug lama yang sudah tidak ada.
  const effectiveActive = slugs.includes(active) ? active : (slugs[0] ?? "");

  useEffect(() => {
    const items = slugKey.split("|").filter(Boolean);
    if (items.length === 0) return;

    let frame = 0;

    const update = () => {
      frame = 0;
      let current = items[0];

      for (const slug of items) {
        const element = document.getElementById(`category-${slug}`);
        if (element && element.getBoundingClientRect().top <= offset) {
          current = slug;
        }
      }

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      if (nearBottom) current = items[items.length - 1];

      setActive((previous) => (previous === current ? previous : current));
    };

    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [slugKey, offset]);

  return effectiveActive;
}

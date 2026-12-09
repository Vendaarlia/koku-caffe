import { useState } from "react";
import { getInitials } from "../lib/format";

const placeholderPalettes: Record<string, string> = {
  donburi: "bg-[#F4E3D7] text-[#8A4B2F]",
  ramen: "bg-[#E6EFE4] text-[#3B5E47]",
  sides: "bg-[#F3EAD7] text-[#8A6A2F]",
  drinks: "bg-[#E3EDE6] text-[#2F5A45]",
};

type MenuImageProps = {
  name: string;
  imageUrl: string | null;
  categorySlug: string;
  isAvailable: boolean;
};

export function MenuImage({
  name,
  imageUrl,
  categorySlug,
  isAvailable,
}: MenuImageProps) {
  const [failed, setFailed] = useState(false);
  const palette =
    placeholderPalettes[categorySlug] ?? "bg-[#F1EDE6] text-[#6B655C]";
  const showImage = Boolean(imageUrl) && !failed;

  return (
    <div
      className={`relative size-[88px] shrink-0 overflow-hidden rounded-2xl ${palette}`}
    >
      {showImage ? (
        <img
          src={imageUrl ?? ""}
          alt={name}
          width={88}
          height={88}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={`size-[88px] object-cover ${isAvailable ? "" : "grayscale opacity-60"}`}
        />
      ) : (
        <div
          role="img"
          aria-label={`Gambar ${name} belum tersedia`}
          className={`flex size-full items-center justify-center text-xl font-bold tracking-wide ${
            isAvailable ? "" : "opacity-[0.85]"
          }`}
        >
          {getInitials(name)}
        </div>
      )}

      {!isAvailable ? (
        <span className="absolute inset-x-0 bottom-0 bg-crimson/95 py-0.5 text-center text-[10px] font-bold tracking-wider text-white uppercase">
          Habis
        </span>
      ) : null}
    </div>
  );
}

import React from "react";
import { Link } from "react-router-dom";
import { ImageOff } from "lucide-react";
import ListingCardOverlays from "./ListingCardOverlays";
import GalleryPhotoIndicator from "./GalleryPhotoIndicator";
import { getListingImages } from "../lib/media";
import { getPromotionMediaClass } from "../lib/promotionStyles";
import { useI18n } from "../i18n";

export default function ListingCardMedia({
  item,
  favoriteId,
  isFavorite = false,
  onFavChange,
  vip = false,
  top = false,
  views = 0,
  className = "listing-card__media",
  photoCount = 0,
  showFavorite = true,
  linkProps,
}) {
  const { t } = useI18n();
  const listingId = item?.id || item?._id;
  const images = React.useMemo(
    () => getListingImages(item, { width: 400 }),
    [item]
  );
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [failedImage, setFailedImage] = React.useState(null);
  const touchStartX = React.useRef(null);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [listingId]);

  const hasMultiple = images.length > 1;

  const setIndexFromPointer = (clientX, element) => {
    if (!hasMultiple || !element) {
      return;
    }

    const rect = element.getBoundingClientRect();
    const ratio = Math.min(
      1,
      Math.max(0, (clientX - rect.left) / rect.width)
    );
    const index = Math.min(
      images.length - 1,
      Math.floor(ratio * images.length)
    );

    setActiveIndex(index);
  };

  const onMouseMove = (event) => {
    setIndexFromPointer(event.clientX, event.currentTarget);
  };

  const onMouseLeave = () => {
    setActiveIndex(0);
  };

  const onTouchStart = (event) => {
    touchStartX.current = event.changedTouches?.[0]?.clientX ?? null;
  };

  const onTouchEnd = (event) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches?.[0]?.clientX;

    touchStartX.current = null;

    if (startX == null || endX == null || !hasMultiple) {
      return;
    }

    const delta = endX - startX;

    if (Math.abs(delta) < 40) {
      return;
    }

    event.stopPropagation();

    setActiveIndex((current) => {
      if (delta < 0) {
        return current === images.length - 1 ? 0 : current + 1;
      }

      return current === 0 ? images.length - 1 : current - 1;
    });
  };

  const image = images[activeIndex] || images[0];
  const photo = image && image !== failedImage ? (
    <img
      src={image}
      alt={item?.title || t("listing.title")}
      loading="lazy"
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      onError={() => setFailedImage(image)}
    />
  ) : (
    <span className="market-photo-missing">
      <ImageOff size={25} aria-hidden="true" />
      <span>{t("marketplace.noPhoto")}</span>
    </span>
  );

  return (
    <div
      className={`${className} ${getPromotionMediaClass({ vip, top })}`.trim()}
      onMouseMove={hasMultiple ? onMouseMove : undefined}
      onMouseLeave={hasMultiple ? onMouseLeave : undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {linkProps ? (
        <Link
          {...linkProps}
          className="block h-full w-full"
          tabIndex={-1}
          aria-label={item?.title || t("listing.title")}
        >
          {photo}
        </Link>
      ) : photo}

      <ListingCardOverlays
        views={views}
        vip={vip}
        top={top}
        morePhotos={hasMultiple ? 0 : Math.max(0, images.length - 1)}
        photoCount={photoCount || (hasMultiple ? images.length : 0)}
        favoriteId={favoriteId}
        isFavorite={isFavorite}
        onFavChange={onFavChange}
        showFavorite={showFavorite}
        compactBottom={hasMultiple}
      />

      {hasMultiple ? (
        <GalleryPhotoIndicator
          variant="compact"
          interaction="hover"
          total={images.length}
          activeIndex={activeIndex}
          onSelect={setActiveIndex}
        />
      ) : null}
    </div>
  );
}

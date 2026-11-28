import React from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import ListingCardMedia from "./ListingCardMedia";
import { getListingCardLinkProps } from "../lib/listingCardNav";
import { useListingViewed } from "../lib/viewedListings";
import { getPromotionCardClass } from "../lib/promotionStyles";
import { getCityLabel } from "../data/locations";
import { formatPrice } from "../lib/format";
import { formatListingTimeAgo } from "../i18n/helpers";
import { useI18n } from "../i18n";

function ListingCard({
  item, onFav, listings, trackSource, className = "", style,
  layout = "grid", fromResults = false,
}) {
  const { t } = useI18n();
  const listingId = item?.id || item?._id;
  const viewed = useListingViewed(listingId);
  const title = item?.title || t("listing.noTitle");
  const location = item?.location || item?.city || t("listing.noLocation");
  const linkProps = {
    ...getListingCardLinkProps(item, { listings, trackSource }),
    state: fromResults ? { fromResults } : undefined,
  };

  return (
    <article
      className={`listing-card market-listing-card group ${
        layout === "list" ? "listing-card--horizontal" : ""
      } ${viewed ? "listing-card--viewed" : ""} ${getPromotionCardClass({
        vip: item?.vip, top: item?.top, highlight: item?.highlight,
      })} ${className}`}
      style={style}
    >
      <ListingCardMedia
        item={item}
        views={item?.views}
        vip={item?.vip}
        top={item?.top}
        favoriteId={listingId}
        isFavorite={item?.isFavorite}
        onFavChange={(active) => onFav?.(listingId, active)}
        linkProps={linkProps}
      />
      <div className="listing-card__body">
        <strong className="listing-card__price">
          {formatPrice(item?.price, { currency: t("price.currency"), emptyLabel: t("price.negotiable") })}
        </strong>
        <h3 className="listing-card__title">
          <Link {...linkProps}>{title}</Link>
        </h3>
        <div className="listing-card__location">
          <span><MapPin size={13} aria-hidden="true" />{getCityLabel(location, t)}</span>
          <time>{formatListingTimeAgo(item, t)}</time>
        </div>
        {viewed && <span className="listing-card__viewed">{t("listing.viewed")}</span>}
      </div>
    </article>
  );
}

export default React.memo(ListingCard);

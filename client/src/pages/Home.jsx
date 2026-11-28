import React from "react";
import { Link } from "react-router-dom";
import ListingCard from "../components/ListingCard";
import RealEstateListingCard from "../components/RealEstateListingCard";
import ListingGridSkeleton from "../components/ListingGridSkeleton";
import AdSlot, { AdFeedCard, useAdCreatives } from "../components/AdSlot";
import HomeBrowse from "../components/HomeBrowse";
import BusinessPromoBanner from "../components/BusinessPromoBanner";
import { api } from "../lib/api";
import { getUserFacingErrorMessage } from "../lib/apiError";
import { useI18n } from "../i18n";
import { getDefaultCity } from "../lib/recommendationProfile";
import { CONSENT_EVENT } from "../lib/cookieConsent";
import { arrangePromotionFeed } from "../lib/listingSort";
import { buildFeedWithAds } from "../lib/adFeed";
import { usePageMeta } from "../lib/usePageMeta";
import { REAL_ESTATE_CAT, DEFAULT_REAL_ESTATE_BROWSE_PATH } from "../data/realEstate";
import { Plus } from "lucide-react";

function SectionHeading({ title, to, action }) {
  return (
    <div className="market-section-heading">
      <h2>{title}</h2>
      <Link to={to} className="market-link">
        {action}
      </Link>
    </div>
  );
}

function RealEstateSection({ items }) {
  const { t } = useI18n();

  if (!items?.length) return null;

  return (
    <section className="space-y-4 animate-fade-in-up">
      <SectionHeading
        title={t("categories.realestate")}
        to={DEFAULT_REAL_ESTATE_BROWSE_PATH}
        action={t("home.viewAll")}
      />

      <div className="listing-grid listing-grid--wide">
        {items.map((ad) => (
          <RealEstateListingCard key={ad.id || ad._id} item={ad} />
        ))}
      </div>
    </section>
  );
}

function ListingFeed({ items, feedAd, interval = 8 }) {
  const rows = buildFeedWithAds(items, feedAd, interval);
  return (
    <div className="listing-grid">
      {rows.map((row, index) =>
        row.type === "ad" ? (
          <AdFeedCard key={`ad-${index}`} ad={row.item} />
        ) : (
          <ListingCard key={row.item.id || row.item._id} item={row.item} listings={items} trackSource="home" />
        )
      )}
    </div>
  );
}

function ListingsSection({ title, items, linkTo }) {
  const { t } = useI18n();
  if (!items.length) return null;
  return (
    <section className="space-y-4">
      <SectionHeading title={title} to={linkTo} action={t("home.viewAll")} />
      <ListingFeed items={items} />
    </section>
  );
}

function BrowseFeed({ newest, recommended, viewed, feedAd, interval }) {
  const { t } = useI18n();
  const [selection, setSelection] = React.useState("new");
  const feeds = [
    { id: "new", label: t("home.newListings"), items: newest },
    { id: "recommended", label: t("marketplace.recommended"), items: recommended },
    { id: "viewed", label: t("home.viewed"), items: viewed },
  ].filter((feed) => feed.items.length);
  const active = feeds.find((feed) => feed.id === selection) || feeds[0];

  return (
    <section className="market-browse-feed" aria-labelledby="market-feed-title">
      <div className="market-section-heading">
        <h2 id="market-feed-title">{t("marketplace.listings")}</h2>
        <Link to="/listing" className="market-link">{t("footer.allListings")}</Link>
      </div>
      <div className="market-feed-switch" role="group" aria-labelledby="market-feed-title">
        {feeds.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={active.id === id} onClick={() => setSelection(id)}>
            {label}
          </button>
        ))}
      </div>
      <ListingFeed items={active.items} feedAd={active.id === "new" ? feedAd : null} interval={interval} />
    </section>
  );
}

export default function Home() {
  const { t } = useI18n();
  const [forYou, setForYou] = React.useState([]);
  const [recentlyViewed, setRecentlyViewed] = React.useState([]);
  const [listings, setListings] = React.useState([]);
  const [realEstateListings, setRealEstateListings] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);

  usePageMeta({
    title: t("home.metaTitle"),
    description: t("home.metaDescription"),
    url: typeof window !== "undefined" ? `${window.location.origin}/` : "",
  });

  React.useEffect(() => {
    const handleConsent = () => setReloadKey((value) => value + 1);
    window.addEventListener(CONSENT_EVENT, handleConsent);
    return () => window.removeEventListener(CONSENT_EVENT, handleConsent);
  }, []);

  React.useEffect(() => {
    let active = true;

    async function loadListings() {
      try {
        setLoading(true);
        setError("");

        const city = getDefaultCity();

        const [recommendations, catalog, realEstate] = await Promise.all([
          api.homeRecommendations({ city, limit: 20 }).catch(() => null),
          api.listings({
            limit: 50,
            sort: "promoted",
          }),
          api.listings({
            cat: REAL_ESTATE_CAT,
            limit: 8,
            sort: "promoted",
            location: "Душанбе",
          }),
        ]);

        if (active) {
          const catalogList = Array.isArray(catalog) ? catalog : [];

          setListings(catalogList);
          setForYou(
            Array.isArray(recommendations?.blocks?.forYou)
              ? recommendations.blocks.forYou
              : []
          );
          setRecentlyViewed(
            Array.isArray(recommendations?.blocks?.recentlyViewed)
              ? recommendations.blocks.recentlyViewed
              : []
          );
          setRealEstateListings(Array.isArray(realEstate) ? realEstate : []);
        }
      } catch (e) {
        if (active) {
          setError(getUserFacingErrorMessage(e, t) || t("errors.loadListings"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadListings();

    return () => {
      active = false;
    };
  }, [reloadKey, t]);

  const recommendedListings = forYou.slice(0, 10);

  const electronicsListings = arrangePromotionFeed(
    listings.filter((item) => item.cat === "electronics")
  ).slice(0, 10);

  const phonesListings = arrangePromotionFeed(
    listings.filter((item) => item.cat === "phones")
  ).slice(0, 10);

  const computersListings = arrangePromotionFeed(
    listings.filter((item) => item.cat === "computers")
  ).slice(0, 10);

  const newestListings = [...listings]
    .sort(
      (a, b) =>
        new Date(b?.bumpedAt || b?.createdAt || 0).getTime() -
        new Date(a?.bumpedAt || a?.createdAt || 0).getTime()
    )
    .slice(0, 10);
  const homeFeed = useAdCreatives("feed_native", { eager: true });

  return (
    <div className="page-shell market-home-page">
      <div className="container-x market-home">
        <HomeBrowse />
        <div>
          <AdSlot placement="home_top" eager className="mb-6 overflow-hidden rounded-3xl" />
          {loading && (
            <ListingGridSkeleton count={12} />
          )}

          {!loading && error && (
            <div className="surface-panel space-y-3 p-6 text-center" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn-secondary" onClick={() => setReloadKey((key) => key + 1)}>
                {t("empty.tryAgain")}
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              {listings.length === 0 ? (
                <section className="market-first-listing" aria-labelledby="market-first-title">
                  <div className="market-first-listing__content">
                    <h2 id="market-first-title">{t("marketplace.firstTitle")}</h2>
                    <p>{t("marketplace.firstHint")}</p>
                    <Link to="/add" className="btn btn-primary">
                      <Plus size={18} aria-hidden="true" />
                      {t("footer.postListing")}
                    </Link>
                  </div>
                  <img src="/img/first-listing.webp" width="1040" height="693" alt="" decoding="async" />
                </section>
              ) : (
                <div className="market-home-feed">
                  <BrowseFeed
                    newest={newestListings}
                    recommended={recommendedListings}
                    viewed={recentlyViewed}
                    feedAd={homeFeed.items[0] || null}
                    interval={homeFeed.interval || 8}
                  />
                  <RealEstateSection items={realEstateListings} />
                  <AdSlot placement="home_mid" className="overflow-hidden rounded-3xl" />
                  <ListingsSection
                    title={t("categories.electronics")}
                    items={electronicsListings}
                    linkTo="/c/electronics"
                  />
                  <ListingsSection
                    title={t("categories.phones")}
                    items={phonesListings}
                    linkTo="/c/phones"
                  />
                  <ListingsSection
                    title={t("categories.computers")}
                    items={computersListings}
                    linkTo="/c/computers"
                  />
                </div>
              )}
              <div className="mt-8"><BusinessPromoBanner /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

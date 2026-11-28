import React from "react";
import { Link, useNavigate } from "react-router-dom";
import ListingCard from "../components/ListingCard";
import RealEstateListingCard from "../components/RealEstateListingCard";
import ListingGridSkeleton from "../components/ListingGridSkeleton";
import AdSlot, { AdFeedCard, useAdCreatives } from "../components/AdSlot";
import CategoryStrip from "../components/CategoryStrip";
import { trackSearch } from "../lib/track";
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
import {
  PlusCircle,
  Search,
  ShieldCheck,
  Tag,
  ArrowRight,
  TrendingUp,
  BadgeCheck,
  Flame,
  Home as HomeIcon,
  Smartphone,
  Monitor,
  Building2,
  Eye,
} from "lucide-react";

function MarketplaceIntro() {
  const { t } = useI18n();
  const navigate = useNavigate();

  const search = (event) => {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("search") || "").trim();
    if (query) trackSearch(query);
    navigate(query ? `/listing?search=${encodeURIComponent(query)}` : "/listing");
  };

  return (
    <>
      <section className="market-hero">
        <img className="market-hero__image" src="/img/realestate.png" alt="" fetchPriority="high" />
        <div className="market-hero__content">
          <h1>{t("marketplace.homeTitle")}</h1>
          <form className="market-search" role="search" onSubmit={search}>
            <Search size={21} aria-hidden="true" />
            <input
              name="search"
              type="search"
              aria-label={t("header.searchPlaceholder")}
              placeholder={t("marketplace.searchExample")}
            />
            <button type="submit" className="btn btn-primary">{t("common.find")}</button>
          </form>
          <Link to="/listing" className="market-hero__catalog">
            {t("footer.allListings")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="market-categories" aria-labelledby="market-categories-title">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="section-title" id="market-categories-title">{t("a11y.categories")}</h2>
          <Link to="/sections" className="market-link">
            {t("marketplace.allCategories")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <CategoryStrip />
      </section>
    </>
  );
}

function RealEstateSection({ items }) {
  const { t } = useI18n();

  if (!items?.length) return null;

  return (
    <section className="space-y-4 animate-fade-in-up">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 icon-box-sun shrink-0">
            <Building2 size={20} />
          </div>
          <div>
            <h2 className="section-title">{t("categories.realestate")}</h2>
            <div className="text-sm text-ink-400">
              {t("listing.count", { count: items.length })}
            </div>
          </div>
        </div>

        <Link
          to={DEFAULT_REAL_ESTATE_BROWSE_PATH}
          className="market-link"
        >
          {t("footer.allListings")}
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className="listing-grid listing-grid--wide">
        {items.map((ad) => (
          <RealEstateListingCard key={ad.id || ad._id} item={ad} />
        ))}
      </div>
    </section>
  );
}

function HorizontalSection({ title, icon: Icon, items, linkTo = "/listing", feedAd = null, interval = 8 }) {
  const { t } = useI18n();
  const rows = buildFeedWithAds(items, feedAd, interval);

  if (!items?.length) return null;

  return (
    <section className="space-y-4 animate-fade-in-up">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-sun-50 grid place-items-center ring-1 ring-sun/15">
            <Icon className="text-sun" size={20} />
          </div>

          <div>
            <h2 className="section-title">{title}</h2>
            <div className="text-sm text-ink-400">
              {t("listing.count", { count: items.length })}
            </div>
          </div>
        </div>

        <Link
          to={linkTo}
          className="market-link"
        >
          {t("home.viewAll")}
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className="listing-grid">
        {rows.map((row, index) =>
          row.type === "ad" ? (
            <AdFeedCard key={`ad-${index}`} ad={row.item} />
          ) : (
          <ListingCard
            key={row.item.id || row.item._id}
            item={row.item}
            listings={items}
            trackSource="home"
          />
          )
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const { t } = useI18n();
  const [forYou, setForYou] = React.useState([]);
  const [recentlyViewed, setRecentlyViewed] = React.useState([]);
  const [personalized, setPersonalized] = React.useState(false);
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
              : catalogList.slice(0, 20)
          );
          setRecentlyViewed(
            Array.isArray(recommendations?.blocks?.recentlyViewed)
              ? recommendations.blocks.recentlyViewed
              : []
          );
          setPersonalized(Boolean(recommendations?.personalized));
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

  const hotListings = (forYou.length ? forYou : listings).slice(0, 10);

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
    <div className="page-shell">
      <div className="container-x market-home">
        <MarketplaceIntro />
        <AdSlot placement="home_top" eager className="overflow-hidden rounded-3xl" />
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
              <div className="surface-panel p-8 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-sun-50 grid place-items-center mb-3 ring-1 ring-sun/15">
                  <Tag className="text-sun" />
                </div>

                <div className="font-display font-semibold text-ink">
                  {t("home.noPublished")}
                </div>

                <p className="text-sm text-ink-400 mt-1">
                  {t("home.noPublishedHint")}
                </p>

                <Link
                  to="/add"
                  className="btn btn-primary mt-4"
                >
                  <PlusCircle size={18} />
                  {t("footer.postListing")}
                </Link>
              </div>
            ) : (
              <div className="space-y-10">
            {recentlyViewed.length > 0 && (
              <HorizontalSection
                title={t("home.viewed")}
                icon={Eye}
                items={recentlyViewed}
                linkTo="/listing"
              />
            )}

            <HorizontalSection
              title={personalized ? t("home.pickedForYou") : t("home.hotDeals")}
              icon={personalized ? Tag : Flame}
              items={hotListings}
              linkTo="/listing"
            />

            <RealEstateSection items={realEstateListings} />

            <AdSlot placement="home_mid" className="overflow-hidden rounded-3xl" />

            <HorizontalSection
              title={t("categories.electronics")}
              icon={HomeIcon}
              items={electronicsListings}
              linkTo="/c/electronics"
            />

            <HorizontalSection
              title={t("categories.phones")}
              icon={Smartphone}
              items={phonesListings}
              linkTo="/c/phones"
            />

            <HorizontalSection
              title={t("categories.computers")}
              icon={Monitor}
              items={computersListings}
              linkTo="/c/computers"
            />

            <HorizontalSection
              title={t("home.newListings")}
              icon={TrendingUp}
              items={newestListings}
              linkTo="/listing"
              feedAd={homeFeed.items[0] || null}
              interval={homeFeed.interval || 8}
            />
          </div>
            )}
            <BusinessPromoBanner />
          </>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in-up">
          <div className="surface-panel p-5">
            <div className="w-11 h-11 icon-box-sun mb-3">
              <ShieldCheck />
            </div>

            <h3 className="font-display font-bold text-lg text-ink">
              {t("home.moderationTitle")}
            </h3>

            <p className="text-sm text-ink-400 mt-2">{t("home.moderationDesc")}</p>
          </div>

          <div className="surface-panel p-5">
            <div className="w-11 h-11 icon-box-sun mb-3">
              <BadgeCheck />
            </div>

            <h3 className="font-display font-bold text-lg text-ink">
              {t("home.accountTitle")}
            </h3>

            <p className="text-sm text-ink-400 mt-2">{t("home.accountDesc")}</p>
          </div>

          <div className="surface-panel p-5">
            <div className="w-11 h-11 icon-box-ink mb-3">
              <ShieldCheck />
            </div>

            <h3 className="font-display font-bold text-lg text-ink">
              {t("home.promotionTitle")}
            </h3>

            <p className="text-sm text-ink-400 mt-2">{t("home.promotionDesc")}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

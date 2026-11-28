import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { HOME_CATEGORIES } from "../data/categories";
import { useI18n } from "../i18n";
import MarketplaceSearch from "./MarketplaceSearch";

const featuredSlugs = ["realestate", "transport", "phones", "furniture", "computers", "services"];
const featuredCategories = featuredSlugs.map((slug) =>
  HOME_CATEGORIES.find((category) => category.slug === slug)
).filter(Boolean);

export default function HomeBrowse() {
  const { t } = useI18n();

  return (
    <>
      <section className="market-hero" aria-labelledby="market-hero-title">
        <div className="market-hero__content">
          <p className="market-hero__location">
            <MapPin size={16} aria-hidden="true" />
            {t("marketplace.marketLocation")}
          </p>
          <h1 id="market-hero-title">
            <span>{t("marketplace.buyTitle")}</span>{" "}
            <span>{t("marketplace.sellTitle")}</span>
          </h1>
          <MarketplaceSearch />
        </div>

        <Link to="/listing" className="market-hero__visual">
          <img
            className="market-hero__image"
            src="/img/marketplace-hero.webp"
            width="1150"
            height="863"
            alt=""
            fetchPriority="high"
          />
          <span className="market-hero__catalog">
            {t("footer.allListings")} <ArrowUpRight size={18} aria-hidden="true" />
          </span>
        </Link>
      </section>

      <section className="market-categories" aria-labelledby="market-categories-title">
        <div className="market-section-heading">
          <h2 id="market-categories-title">{t("a11y.categories")}</h2>
          <Link to="/sections" className="market-link">
            {t("marketplace.allCategories")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <ul className="market-category-tiles">
          {featuredCategories.map(({ slug, landingPath, img }) => (
            <li key={slug} className={`market-category-tile market-category-tile--${slug}`}>
              <Link to={landingPath}>
                <span>{t(`categoriesShort.${slug}`)}</span>
                <ArrowUpRight size={17} aria-hidden="true" />
                <img src={img} alt="" decoding="async" loading="lazy" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

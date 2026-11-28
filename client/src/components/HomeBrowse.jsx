import React from "react";
import { Link } from "react-router-dom";
import { LayoutGrid } from "lucide-react";
import { HOME_CATEGORIES } from "../data/categories";
import { useI18n } from "../i18n";
import MarketplaceSearch from "./MarketplaceSearch";

const featuredSlugs = ["transport", "realestate", "phones", "furniture", "clothing", "computers", "kids", "services"];
const featuredCategories = featuredSlugs.map((slug) =>
  HOME_CATEGORIES.find((category) => category.slug === slug)
).filter(Boolean);

export default function HomeBrowse() {
  const { t } = useI18n();

  return (
    <>
      <section className="market-discover" aria-labelledby="market-discover-title">
        <h1 id="market-discover-title">{t("marketplace.marketLocation")}</h1>
        <MarketplaceSearch withLocation />
      </section>

      <section className="market-categories" aria-labelledby="market-categories-title">
        <div className="market-section-heading">
          <h2 id="market-categories-title">{t("a11y.categories")}</h2>
          <Link to="/sections" className="market-link">
            <LayoutGrid size={16} aria-hidden="true" />
            {t("marketplace.allCategories")}
          </Link>
        </div>
        <ul className="market-category-tiles">
          {featuredCategories.map(({ slug, landingPath }) => (
            <li key={slug}>
              <Link to={landingPath} className={`market-category-tile market-category-tile--${slug}`}>
                <span className="market-category-tile__media">
                  <img src={`/img/browse/${slug}.webp`} alt="" width="320" height="246" decoding="async" />
                </span>
                <span className="market-category-tile__label">{t(`categoriesShort.${slug}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

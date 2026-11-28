import React from "react";
import { ArrowRight, Home } from "lucide-react";
import { Link } from "react-router-dom";
import MarketplaceSearch from "../components/MarketplaceSearch";
import { useI18n } from "../i18n";
import { usePageMeta } from "../lib/usePageMeta";

export default function NotFound() {
  const { t } = useI18n();
  usePageMeta({ title: t("notFound.title") });

  return (
    <div className="container-x">
      <section className="market-not-found">
        <span className="market-not-found__number" aria-hidden="true">404</span>
        <h1>{t("notFound.title")}</h1>
        <MarketplaceSearch />
        <div className="market-not-found__links">
          <Link to="/" className="btn btn-secondary">
            <Home size={17} aria-hidden="true" /> {t("notFound.home")}
          </Link>
          <Link to="/listing" className="market-link">
            {t("nav.catalog")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

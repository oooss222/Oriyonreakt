import React from "react";
import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../i18n";
import { trackSearch } from "../lib/track";

export default function MarketplaceSearch() {
  const { t } = useI18n();
  const navigate = useNavigate();

  function search(event) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("search") || "").trim();
    if (query) trackSearch(query);
    navigate(query ? `/listing?search=${encodeURIComponent(query)}` : "/listing");
  }

  return (
    <form className="market-search market-search--standalone" role="search" onSubmit={search}>
      <Search size={22} aria-hidden="true" />
      <input
        name="search"
        type="search"
        aria-label={t("header.searchPlaceholder")}
        placeholder={t("home.heroSearchPlaceholder")}
      />
      <button type="submit" className="btn btn-primary">{t("common.find")}</button>
    </form>
  );
}

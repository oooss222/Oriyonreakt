import React from "react";
import { ChevronDown, MapPin, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { LOCATIONS, getCityLabel } from "../data/locations";
import { useI18n } from "../i18n";
import { trackSearch } from "../lib/track";

export default function MarketplaceSearch({ withLocation = false }) {
  const { t } = useI18n();
  const navigate = useNavigate();

  function search(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const query = String(data.get("search") || "").trim();
    const city = data.get("location");
    const params = new URLSearchParams();
    if (query) {
      trackSearch(query);
      params.set("search", query);
    }
    if (city) params.set("location", city);
    navigate({ pathname: "/listing", search: params.toString() });
  }

  return (
    <form className={withLocation ? "market-find" : "market-search market-search--standalone"} role="search" onSubmit={search}>
      <label className="market-find__query">
        <Search size={21} aria-hidden="true" />
        <input name="search" type="search" aria-label={t("header.searchPlaceholder")} placeholder={t("home.heroSearchPlaceholder")} />
      </label>
      {withLocation && (
        <label className="market-find__city">
          <MapPin size={17} aria-hidden="true" />
          <select name="location" aria-label={t("form.location")} defaultValue="">
            <option value="">{t("marketplace.wholeCountry")}</option>
            {LOCATIONS.map((city) => (
              <option key={city} value={city}>{getCityLabel(city, t)}</option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      )}
      <button type="submit" className="btn btn-primary">{t("common.find")}</button>
    </form>
  );
}

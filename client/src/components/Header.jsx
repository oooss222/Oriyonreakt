import React from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  Search,
  User,
  PlusCircle,
  Heart,
  Wallet,
  Scale,
  LogIn,
  MessageCircle,
  ClipboardCheck,
} from "lucide-react";

import { api } from "../lib/api";
import { trackSearch } from "../lib/track";
import { TOKEN_KEY, USER_KEY } from "../lib/auth";
import { canAccessModeration } from "../lib/adminUtils";
import { subscribeModerationQueue } from "../lib/moderationSocket";
import { useUnreadCount } from "../lib/unread";
import CategoryStrip from "./CategoryStrip";
import HeaderSearchSuggestions from "./HeaderSearchSuggestions";
import MarketplaceWordmark from "./MarketplaceWordmark";
import LanguageSwitcher from "./LanguageSwitcher";
import UnreadBadge from "./UnreadBadge";
import { useI18n } from "../i18n";
import { readCompareTotalCount } from "../lib/compareListings";
import { COMPARE_HUB_PATH } from "../lib/compareConfig";

export default function Header({ variant = "full" }) {
  const nav = useNavigate();
  const location = useLocation();
  const [sp] = useSearchParams();
  const isMinimal = variant === "minimal";
  const { t, lang } = useI18n();

  const numberLocale =
    lang === "en" ? "en-US" : lang === "tg" ? "tg-TJ" : "ru-RU";

  const [q, setQ] = React.useState(sp.get("search") || sp.get("q") || "");
  const [catalogTotal, setCatalogTotal] = React.useState(0);
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const [moderationCount, setModerationCount] = React.useState(0);
  const [compareCount, setCompareCount] = React.useState(0);


  const token = localStorage.getItem(TOKEN_KEY) || "";

  const user = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  }, []);

  const pathname = location.pathname;
  const onHome = pathname === "/";
  const showMobileSearch = !onHome && !isMinimal && pathname !== "/add"
    && !pathname.startsWith("/edit/") && !pathname.startsWith("/ad/");
  const onMessagesPage = pathname === "/messages";
  const badgeCount = useUnreadCount(Boolean(token) && !onMessagesPage);
  const canModerate = canAccessModeration(user?.role);

  React.useEffect(() => {
    if (!token || !canModerate) {
      setModerationCount(0);
      return undefined;
    }

    let active = true;

    api
      .moderationQueueCount(token)
      .then((data) => {
        if (active) setModerationCount(Number(data?.pendingCount || 0));
      })
      .catch(() => {
        if (active) setModerationCount(0);
      });

    const unsubscribe = subscribeModerationQueue((payload) => {
      if (payload?.pendingCount != null) {
        setModerationCount(Number(payload.pendingCount || 0));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [token, canModerate]);

  const isBrowsePage =
    !isMinimal &&
    (pathname === "/listing" ||
    pathname === "/sections" ||
    pathname === "/realestate" ||
    pathname.startsWith("/realestate/") ||
    pathname.startsWith("/c/"));

  const urlQuery = sp.get("search") || sp.get("q") || "";
  React.useEffect(() => {
    setQ(urlQuery);
    setShowSuggestions(false);
  }, [pathname, urlQuery]);

  React.useEffect(() => {
    const syncCompare = () => {
      setCompareCount(readCompareTotalCount());
    };

    syncCompare();
    window.addEventListener("diyor:compare-change", syncCompare);
    return () => window.removeEventListener("diyor:compare-change", syncCompare);
  }, [pathname]);

  React.useEffect(() => {
    let active = true;

    async function loadCount() {
      try {
        const data = await api.listingCount({});
        if (active) {
          setCatalogTotal(Number(data?.total || 0));
        }
      } catch {
        if (active) setCatalogTotal(0);
      }
    }

    loadCount();

    return () => {
      active = false;
    };
  }, []);

  const listingsCountLabel = React.useMemo(() => {
    if (!catalogTotal) return t("header.searchPlaceholder");
    return t("header.searchAmong", {
      count: catalogTotal.toLocaleString(numberLocale),
    });
  }, [catalogTotal, t, numberLocale]);

  const go = React.useCallback(() => {
    const text = q.trim();
    setShowSuggestions(false);

    if (text) {
      trackSearch(text);
      nav(`/listing?search=${encodeURIComponent(text)}`);
    } else {
      nav("/listing");
    }
  }, [q, nav]);

  const renderSuggestions = (idSuffix) => (
    <HeaderSearchSuggestions
      idSuffix={idSuffix}
      query={q}
      visible={showSuggestions}
      onSelect={(ad, id) => {
        sessionStorage.setItem("ad_preview", JSON.stringify(ad));
        setShowSuggestions(false);
        nav(`/ad/${id}`);
      }}
      onNavigate={() => {
        setShowSuggestions(false);
        go();
      }}
    />
  );

  const searchField = (compact = false) => (
    <form
      className="market-search market-search--header"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setShowSuggestions(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && showSuggestions) {
          event.currentTarget.querySelector("input")?.focus();
          setShowSuggestions(false);
        }

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const options = [...event.currentTarget.querySelectorAll('[role="option"]')];
          if (!options.length) return;
          event.preventDefault();
          const current = options.indexOf(document.activeElement);
          const next = event.key === "ArrowDown" ? current + 1 : current - 1;
          options[(next + options.length) % options.length]?.focus();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        go();
      }}
    >
      <Search size={19} aria-hidden="true" />
      <input
        type="search"
        value={q}
        role="combobox"
        aria-label={t("header.searchPlaceholder")}
        aria-expanded={showSuggestions && q.trim().length >= 2}
        aria-controls={`header-search-suggestions-${compact ? "mobile" : "desktop"}`}
        aria-autocomplete="list"
        onFocus={() => setShowSuggestions(true)}
        onChange={(event) => {
          setQ(event.target.value);
          setShowSuggestions(true);
        }}
        placeholder={listingsCountLabel}
      />
      <button type="submit" className="btn btn-primary">
        {t("common.find")}
      </button>
      {renderSuggestions(compact ? "mobile" : "desktop")}
    </form>
  );

  return (
    <>
      <header className="market-header sticky top-0 z-50">
        <div className="container-x">
        <div className="market-header__desktop hidden min-h-[4.5rem] items-center gap-4 lg:flex">
          <MarketplaceWordmark />

          {onHome && (
            <div className="market-header__browse">
              <Link to="/listing" className="btn btn-ghost">{t("nav.catalog")}</Link>
              <Link to="/sections" className="btn btn-ghost">{t("a11y.categories")}</Link>
            </div>
          )}
          {!isMinimal && !onHome ? (
            <div className="min-w-0 flex-1">{searchField(false)}</div>
          ) : (
            <div className="flex-1" aria-hidden="true" />
          )}

          <nav className="flex shrink-0 items-center gap-0.5">
            {isMinimal ? (
              <>
                <Link
                  to="/listing"
                  className="hidden sm:inline px-3 py-2 rounded-lg text-sm font-medium text-ink-600 hover:bg-mist hover:text-ink transition"
                >
                  {t("nav.catalog")}
                </Link>
                <Link
                  to="/"
                  className="px-3 py-2 rounded-lg text-sm font-medium text-ink-600 hover:bg-mist hover:text-ink transition"
                >
                  {t("nav.backHome")}
                </Link>
              </>
            ) : (
              <>
            <LanguageSwitcher className="hidden sm:block" />

            <Link
              to="/profile?tab=fav"
              className="icon-btn gap-1.5 px-2.5 xl:min-w-0 xl:px-3"
              title={t("nav.favorites")}
              aria-label={t("nav.favorites")}
            >
              <Heart size={20} />
              <span className="hidden xl:inline text-xs font-semibold">
                {t("nav.favorites")}
              </span>
            </Link>

            <Link
              to="/messages"
              className="relative icon-btn gap-1.5 px-2.5 xl:min-w-0 xl:px-3"
              title={t("nav.messages")}
              aria-label={t("nav.messages")}
            >
              <MessageCircle size={20} />
              <span className="hidden xl:inline text-xs font-semibold">
                {t("nav.messages")}
              </span>
              <UnreadBadge count={badgeCount} />
            </Link>

            <Link
              to={COMPARE_HUB_PATH}
              className="relative icon-btn"
              title={t("nav.compare")}
              aria-label={t("nav.compare")}
            >
              <Scale size={20} />
              <UnreadBadge count={compareCount} color="bg-sun" />
            </Link>

            {canModerate && (
              <Link
                to="/admin?section=moderation"
                className="relative icon-btn"
                title={t("nav.moderation")}
                aria-label={t("nav.moderation")}
              >
                <ClipboardCheck size={20} />
                <UnreadBadge count={moderationCount} color="bg-amber-500" />
              </Link>
            )}

            {token ? (
              <>
                <Link
                  to="/profile?tab=wallet"
                  className="icon-btn"
                  title={t("nav.wallet")}
                  aria-label={t("nav.wallet")}
                >
                  <Wallet size={20} />
                </Link>

                <Link
                  to="/profile?tab=profile"
                  className="icon-btn gap-1.5 px-2.5 xl:min-w-0 xl:px-3"
                  title={user?.name || t("nav.profile")}
                  aria-label={user?.name || t("nav.profile")}
                >
                  <User size={20} />
                  <span className="hidden xl:inline text-xs font-semibold max-w-[7rem] truncate">
                    {user?.name || t("nav.profile")}
                  </span>
                </Link>
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 min-h-[var(--touch)] px-3 rounded-xl border border-ink/15 text-sm font-semibold text-ink hover:bg-mist transition"
                title={t("nav.login")}
                aria-label={t("nav.login")}
              >
                <LogIn size={18} />
                <span className="hidden sm:inline">{t("nav.login")}</span>
              </Link>
            )}
              </>
            )}
          </nav>

          <Link to="/add" className="btn btn-primary market-post-button shrink-0">
            <PlusCircle size={17} />
            {t("header.addListing")}
          </Link>
        </div>

        <div className="space-y-2 py-2 lg:hidden">
          <div className="flex min-h-10 items-center gap-2">
            <MarketplaceWordmark />
            <div className="flex-1" />
            {isMinimal ? (
              <Link to="/listing" className="btn btn-ghost">{t("nav.catalog")}</Link>
            ) : (
              <Link
                to={COMPARE_HUB_PATH}
                className="icon-btn relative"
                aria-label={t("nav.compare")}
              >
                <Scale size={20} />
                <UnreadBadge count={compareCount} color="bg-sun" />
              </Link>
            )}
            <LanguageSwitcher />
            {onHome && (
              <Link to="/add" className="btn btn-primary market-post-button">
                <PlusCircle size={17} />
                {t("nav.add")}
              </Link>
            )}
          </div>
          {showMobileSearch && searchField(true)}
        </div>
      </div>
      </header>

      {isBrowsePage && <CategoryStrip compact />}
    </>
  );
}

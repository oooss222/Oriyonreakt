import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Facebook, Mail, MapPin, Plus } from "lucide-react";
import AdSlot from "./AdSlot";
import MarketplaceWordmark from "./MarketplaceWordmark";
import { useI18n } from "../i18n";

export default function Footer() {
  const year = new Date().getFullYear();
  const { t } = useI18n();

  return (
    <>
      <AdSlot placement="footer" className="container-x overflow-hidden rounded-3xl" />

      <footer className="market-footer">
        <div className="container-x">
          <div className="market-footer__action">
            <h2>{t("marketplace.footerSell")}</h2>
            <Link to="/add" className="btn">
              <Plus size={20} aria-hidden="true" />
              {t("footer.postListing")}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <div className="market-footer__links">
            <div className="market-footer__brand">
              <MarketplaceWordmark />
              <p>{t("footer.tagline")}</p>
            </div>

            <nav aria-labelledby="footer-links">
              <h3 id="footer-links">{t("footer.sections")}</h3>
              <ul>
                <li><Link to="/listing">{t("footer.allListings")}</Link></li>
                <li><Link to="/sections">{t("marketplace.allCategories")}</Link></li>
                <li><Link to="/policy">{t("footer.sitePolicy")}</Link></li>
                <li><Link to="/advertise">{t("ads.pageTitle")}</Link></li>
              </ul>
            </nav>

            <address aria-labelledby="footer-contacts">
              <h3 id="footer-contacts">{t("footer.contacts")}</h3>
              <ul>
                <li>
                  <a href="mailto:info@diyor.tj">
                    <Mail size={17} aria-hidden="true" /> info@diyor.tj
                  </a>
                </li>
                <li><MapPin size={17} aria-hidden="true" /> {t("footer.location")}</li>
                <li>
                  <a
                    href="https://www.facebook.com/share/1BXsEgEbou/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Facebook size={17} aria-hidden="true" /> {t("footer.facebook")}
                  </a>
                </li>
              </ul>
            </address>

            <details className="market-footer__safety">
              <summary>{t("footer.safeDeals")}</summary>
              <ul>
                <li>{t("footer.safeTip1")}</li>
                <li>{t("footer.safeTip2")}</li>
                <li>{t("footer.safeTip3")}</li>
                <li>{t("footer.safeTip4")}</li>
              </ul>
            </details>
          </div>

          <p className="market-footer__copyright">© {year} Diyor.tj · {t("footer.copyright")}</p>
        </div>
      </footer>
    </>
  );
}

import React from "react";
import { Tag } from "lucide-react";
import { Link } from "react-router-dom";

export default function MarketplaceWordmark() {
  return (
    <Link to="/" className="market-wordmark" aria-label="Diyor.tj">
      <span className="market-wordmark__symbol" aria-hidden="true"><Tag size={19} /></span>
      <span>Diyor<span className="market-wordmark__domain">.tj</span></span>
    </Link>
  );
}

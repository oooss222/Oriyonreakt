import {
  getOrCreateSessionId,
  getRecommendationHeaders,
  readRecommendationProfile,
} from "./recommendationProfile";
import { hasAnalyticsConsent } from "./cookieConsent";
import { ApiError } from "./apiError";
import { downloadBlob } from "./download";

const LANG_STORAGE_KEY = "diyor_lang";
const NETWORK_ERROR_MESSAGES = {
  ru: "Нет соединения с сервером. Проверьте интернет и попробуйте снова.",
  en: "No connection to the server. Check your internet and try again.",
  tg: "Пайваст бо сервер нест. Интернетро санҷед ва аз нав кӯшиш кунед.",
};
const SERVER_UNAVAILABLE_MESSAGES = {
  ru: "Сервер временно недоступен. Попробуйте через минуту.",
  en: "The server is temporarily unavailable. Try again in a minute.",
  tg: "Сервер муваққатан дастрас нест. Пас аз як дақиқа кӯшиш кунед.",
};

function localizedMessage(dict) {
  try {
    const lang = String(localStorage.getItem(LANG_STORAGE_KEY) || "").toLowerCase();
    return dict[lang] || dict.ru;
  } catch {
    return dict.ru;
  }
}

export const API = (
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_URL ||
  "/api"
).replace(/\/$/, "");

async function request(
  path,
  {
    method = "GET",
    body,
    token,
    signal,
    headers: extraHeaders = {},
  } = {}
) {
  const headers = { ...extraHeaders };

  if (!(body instanceof FormData)) {
    headers["Content-Type"] =
      "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res;

  try {
    res = await fetch(
      `${API}${path}`,
      {
        method,
        headers,
        signal,

        body: body
          ? body instanceof FormData
            ? body
            : JSON.stringify(body)
          : undefined,
      }
    );
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError(localizedMessage(NETWORK_ERROR_MESSAGES), {
      kind: "network",
      cause: err,
    });
  }

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;

    let code = "";
    let details = {};

    try {
      const err = await res.json();

      msg =
        err.error ||
        JSON.stringify(err);
      code = String(err.code || "");
      details = err && typeof err === "object" ? err : {};

      if (/listing limit reached/i.test(String(msg))) {
        code = code || "LISTING_LIMIT_REACHED";
      }
    } catch {}

    if (res.status === 401 && token && !signal?.aborted && localStorage.getItem("auth_token") === token) {
      localStorage.removeItem("auth_token");
    }

    if (res.status === 503 || res.status === 502) {
      msg = localizedMessage(SERVER_UNAVAILABLE_MESSAGES);
    }

    const error = new ApiError(msg, { kind: "http", status: res.status, code });
    error.details = details;
    error.limit = details.limit;
    error.activeListings = details.activeListings;
    throw error;
  }

  const text = await res.text();

  try {
    return text
      ? JSON.parse(text)
      : null;
  } catch {
    return text;
  }
}

export const api = {
  register: (data) =>
    request("/auth/register", {
      method: "POST",
      body: data,
    }),

  login: (data) =>
    request("/auth/login", {
      method: "POST",
      body: data,
    }),

  sendPhoneCode: (data) =>
    request("/auth/phone/send-code", {
      method: "POST",
      body: data,
    }),

  verifyPhoneCode: (data) =>
    request("/auth/phone/verify", {
      method: "POST",
      body: data,
    }),

  checkIdentity: (data) =>
    request("/auth/check-identity", {
      method: "POST",
      body: data,
    }),

  me: (token, signal) =>
    request("/users/me", {
      token,
      signal,
    }),

  sellerPublic: (id) => request(`/users/${id}/public`),

  updateMe: (token, data) =>
    request("/users/me", {
      method: "PUT",
      token,
      body: data,
    }),

  businessStats: (token) =>
    request("/users/me/business", {
      token,
    }),

  sellerAnalytics: (token, period = "7d") =>
    request(`/users/me/analytics?period=${encodeURIComponent(period)}`, {
      token,
    }),

  bumpAllListings: (token) =>
    request("/users/me/business/bump-all", {
      method: "POST",
      token,
    }),

  getVerification: (token) =>
    request("/auth/verification", {
      token,
    }),

  requestEmailVerification: (
    token
  ) =>
    request("/auth/verification", {
      method: "POST",
      token,
    }),

  listings: (params = {}) => {
    const q = new URLSearchParams(
      params
    ).toString();

    return request(
      `/listings${q ? `?${q}` : ""}`
    );
  },

  listingStats: (cat, location = "") => {
    const params = new URLSearchParams({ cat });
    if (location) params.set("location", location);
    return request(`/listings/stats?${params.toString()}`);
  },

  listingMarketStats: ({ cat, location = "", subcategory = "" } = {}) => {
    const params = new URLSearchParams({ cat });
    if (location) params.set("location", location);
    if (subcategory) params.set("subcategory", subcategory);
    return request(`/listings/market-stats?${params.toString()}`);
  },

  getCompareLists: (token) =>
    request("/users/me/compare", {
      token,
    }),

  getCompareList: (token, cat) =>
    request(`/users/me/compare/${encodeURIComponent(cat)}`, {
      token,
    }),

  getListingDraft: (token) =>
    request("/users/me/listing-draft", {
      token,
    }),

  saveListingDraftRemote: (token, payload) =>
    request("/users/me/listing-draft", {
      method: "PUT",
      token,
      body: payload,
    }),

  clearListingDraftRemote: (token) =>
    request("/users/me/listing-draft", {
      method: "DELETE",
      token,
    }),

  saveCompareList: (token, cat, entries) =>
    request(`/users/me/compare/${encodeURIComponent(cat)}`, {
      method: "PUT",
      token,
      body: { entries },
    }),

  listingCount: (params = {}) => {
    const q = new URLSearchParams(params).toString();

    return request(`/listings/count${q ? `?${q}` : ""}`);
  },

  listingSuggest: (q, limit = 8) =>
    request(
      `/listings/suggest?q=${encodeURIComponent(q)}&limit=${encodeURIComponent(limit)}`
    ),

  listingById: (id) =>
    request(`/listings/${encodeURIComponent(id)}`, {
      token: localStorage.getItem("auth_token") || undefined,
    }),

  compareImport: (body, token) =>
    request("/compare/import", {
      method: "POST",
      body,
      token,
    }),

  developments: (city = "") =>
    request(`/developments${city ? `?city=${encodeURIComponent(city)}` : ""}`),

  developmentBySlug: (slug) =>
    request(`/developments/${encodeURIComponent(slug)}`),

  recordListingView: (id) =>
    request(`/listings/${id}/view`, {
      method: "POST",
    }),

  trackEvents: (payload) =>
    request("/events", {
      method: "POST",
      body: payload,
    }),

  homeRecommendations: ({ city = "Душанбе", limit = 20 } = {}) => {
    const profile = readRecommendationProfile();
    const token = localStorage.getItem("auth_token") || "";
    const q = new URLSearchParams({
      city,
      limit: String(limit),
      sessionId: profile.sid || getOrCreateSessionId(),
    }).toString();

    return request(`/recommendations/home?${q}`, {
      token: token || undefined,
      headers: hasAnalyticsConsent() ? getRecommendationHeaders(profile) : {},
    });
  },

  reportListing: (token, id, body) =>
    request(`/listings/${id}/report`, {
      method: "POST",
      token,
      body,
    }),

  messageInbox: (token, { archived = false } = {}) =>
    request(
      `/messages/inbox${archived ? "?archived=1" : ""}`,
      {
        token,
      }
    ),

  messageThread: (token, listingId, peerId, { autoRead = true } = {}) =>
    request(
      `/messages/${encodeURIComponent(listingId)}?peerId=${encodeURIComponent(peerId)}${
        autoRead ? "" : "&autoRead=0"
      }`,
      {
        token,
      }
    ),

  markMessagesRead: (token, listingId, peerId) =>
    request(
      `/messages/${encodeURIComponent(listingId)}/read?peerId=${encodeURIComponent(peerId)}`,
      {
        method: "POST",
        token,
      }
    ),

  markMessagesUnread: (token, listingId, peerId) =>
    request(
      `/messages/${encodeURIComponent(listingId)}/unread?peerId=${encodeURIComponent(peerId)}`,
      {
        method: "POST",
        token,
      }
    ),

  updateChatThread: (token, listingId, body) =>
    request(`/messages/threads/${encodeURIComponent(listingId)}`, {
      method: "PATCH",
      token,
      body,
    }),

  blockChatUser: (token, userId) =>
    request(`/messages/blocks/${userId}`, {
      method: "POST",
      token,
    }),

  unblockChatUser: (token, userId) =>
    request(`/messages/blocks/${userId}`, {
      method: "DELETE",
      token,
    }),

  sendMessage: (token, listingId, text, receiverId, attachmentUrl = "") =>
    request(`/messages/${encodeURIComponent(listingId)}`, {
      method: "POST",
      token,
      body: {
        text,
        receiverId,
        attachmentUrl: attachmentUrl || undefined,
      },
    }),

  myListings: (token) =>
    request("/listings/mine", {
      token,
    }),


  uploadImages: (
    token,
    formData
  ) =>
    request("/upload/images", {
      method: "POST",
      token,
      body: formData,
    }),

  createListing: (token, data) =>
    request("/listings", {
      method: "POST",
      token,
      body: data,
    }),

  updateListing: (
    token,
    id,
    body
  ) =>
    request(`/listings/${id}`, {
      method: "PUT",
      token,
      body,
    }),

  deleteListing: (token, id) =>
    request(`/listings/${id}`, {
      method: "DELETE",
      token,
    }),

  markListingSold: (token, id) =>
    request(`/listings/${id}/sold`, {
      method: "POST",
      token,
    }),

  archiveListing: (token, id) =>
    request(`/listings/${id}/archive`, {
      method: "POST",
      token,
    }),

  republishListing: (token, id) =>
    request(`/listings/${id}/republish`, {
      method: "POST",
      token,
    }),

  promoteListing: (token, id, type, days) =>
    request(`/listings/${id}/promote`, {
      method: "POST",
      token,
      body: { type, days },
    }),

  adminDeleteListing: (token, id) =>
  request(`/admin/listings/${id}`, {
    method: "DELETE",
    token,
  }),

  favorites: (token) =>
    request("/favorites", {
      token,
    }),

  addFavorite: (token, id) =>
    request(`/favorites/${id}`, {
      method: "POST",
      token,
    }),

  removeFavorite: (
    token,
    id
  ) =>
    request(`/favorites/${id}`, {
      method: "DELETE",
      token,
    }),

  topUpWallet: (
    token,
    amount
  ) =>
    request(
      "/users/me/wallet/top-up",
      {
        method: "POST",
        token,
        body: {
          amount,
        },
      }
    ),

  paymentConfig: () => request("/payments/config"),

  initAlifWalletTopUp: (token, amount) =>
    request("/payments/alif/wallet-top-up", {
      method: "POST",
      token,
      body: { amount },
    }),

  syncAlifPayment: (token, orderId) =>
    request(`/payments/alif/sync/${encodeURIComponent(orderId)}`, {
      method: "POST",
      token,
    }),

  walletTransactions: (token, limit = 50) =>
    request(`/users/me/wallet/transactions?limit=${encodeURIComponent(limit)}`, {
      token,
    }),

  adminUsers: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.q) qs.set("q", params.q);
    if (params.role) qs.set("role", params.role);
    if (params.status) qs.set("status", params.status);
    if (params.sort) qs.set("sort", params.sort);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.business && params.business !== "all") {
      qs.set("business", params.business);
    }

    const query = qs.toString();

    return request(`/admin/users${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  adminStats: (token, signal) =>
    request("/admin/stats", {
      token,
      signal,
    }),

  adminFinanceSummary: (token, signal) =>
    request("/admin/finance/summary", { token, signal }),

  adminFinanceTransactions: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.type) qs.set("type", params.type);
    if (params.q) qs.set("q", params.q);
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.userId) qs.set("userId", params.userId);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));

    const query = qs.toString();

    return request(`/admin/finance/transactions${query ? `?${query}` : ""}`, {
      token,
      signal: params.signal,
    });
  },

  adminFinanceReports: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);

    const query = qs.toString();

    return request(`/admin/finance/reports${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  adminFinancePayments: (token) =>
    request("/admin/finance/payments", { token }),

  adminFinanceAlifOrders: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.status) qs.set("status", params.status);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));

    const query = qs.toString();

    return request(`/admin/finance/alif-orders${query ? `?${query}` : ""}`, { token });
  },

  adminSyncAlifOrder: (token, orderId) =>
    request(`/admin/finance/alif-orders/${encodeURIComponent(orderId)}/sync`, {
      method: "POST",
      token,
    }),

  savedSearches: (token) => request("/saved-searches", { token }),

  saveSavedSearch: (token, body) =>
    request("/saved-searches", {
      method: "POST",
      token,
      body,
    }),

  deleteSavedSearch: (token, id) =>
    request(`/saved-searches/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  sellerReviews: (sellerId) =>
    request(`/reviews/seller/${encodeURIComponent(sellerId)}`),

  createSellerReview: (token, body) =>
    request("/reviews", {
      method: "POST",
      token,
      body,
    }),

  ads: ({
    placement,
    cat = "",
    city = "",
    q = "",
    platform = "web",
    device = "",
    lang = "",
    viewer = "",
    appVersion = "",
  } = {}) => {
    const qs = new URLSearchParams();

    qs.set("placement", placement);
    if (cat) qs.set("cat", cat);
    if (city) qs.set("city", city);
    if (q) qs.set("q", q);
    if (platform) qs.set("platform", platform);
    if (device) qs.set("device", device);
    if (lang) qs.set("lang", lang);
    if (viewer) qs.set("viewer", viewer);
    if (appVersion) qs.set("app_version", appVersion);

    return request(`/ads?${qs.toString()}`);
  },

  trackAdImpression: (body) =>
    request("/ads/impression", {
      method: "POST",
      body,
    }),

  trackAd: (id, type = "impression") =>
    request(`/ads/${encodeURIComponent(id)}/track`, {
      method: "POST",
      body: { type },
    }),

  adInquiry: (body) =>
    request("/ads/inquiries", {
      method: "POST",
      body,
    }),

  adminAdPlacements: (token) => request("/admin/ads/placements", { token }),

  adminUpdateAdPlacement: (token, code, body) =>
    request(`/admin/ads/placements/${encodeURIComponent(code)}`, {
      method: "PUT",
      token,
      body,
    }),

  adminAdInquiries: (token) => request("/admin/ads/inquiries", { token }),

  adminAdDaily: (token) => request("/admin/ads/daily", { token }),

  adminSetAdStatus: (token, id, status) =>
    request(`/admin/ads/${encodeURIComponent(id)}/status`, {
      method: "POST",
      token,
      body: { status },
    }),

  adminAdStats: (token, signal) => request("/admin/ads/stats", { token, signal }),

  adminAds: (token, { q, limit, offset, signal } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (limit) params.set("limit", limit);
    if (offset) params.set("offset", offset);
    return request(`/admin/ads${params.size ? `?${params}` : ""}`, { token, signal });
  },

  adminCreateAd: (token, body) =>
    request("/admin/ads", {
      method: "POST",
      token,
      body,
    }),

  adminUpdateAd: (token, id, body) =>
    request(`/admin/ads/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body,
    }),

  adminDeleteAd: (token, id) =>
    request(`/admin/ads/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  adminFinancePromotions: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);

    const query = qs.toString();

    return request(`/admin/finance/promotions${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  adminFinanceAudit: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));

    const query = qs.toString();

    return request(`/admin/finance/audit${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  adminFinanceSendReport: (token, body = {}) =>
    request("/admin/finance/send-report", {
      method: "POST",
      token,
      body,
    }),

  adminGetUser: (token, userId) =>
    request(`/admin/users/${userId}`, {
      token,
    }),

  adminUserWalletTransactions: (token, userId, limit = 50) =>
    request(
      `/admin/users/${userId}/wallet/transactions?limit=${encodeURIComponent(limit)}`,
      { token }
    ),

  adminAdjustUserWallet: (token, userId, amount, description = "") =>
    request(`/admin/users/${userId}/wallet/adjust`, {
      method: "POST",
      token,
      body: { amount, description },
    }),

  adminSetUserRole: (
    token,
    userId,
    role
  ) =>
    request(
      `/admin/users/${userId}/role`,
      {
        method: "PUT",
        token,
        body: {
          role,
        },
      }
    ),

  adminBlockUser: (
    token,
    userId
  ) =>
    request(
      `/admin/users/${userId}/block`,
      {
        method: "POST",
        token,
      }
    ),

  adminUnblockUser: (
    token,
    userId
  ) =>
    request(
      `/admin/users/${userId}/unblock`,
      {
        method: "POST",
        token,
      }
    ),

  adminVerifyBusiness: (token, userId, verified = true) =>
    request(`/admin/users/${userId}/business-verify`, {
      method: "POST",
      token,
      body: { verified },
    }),

  adminSetBusinessAccount: (token, userId, data) =>
    request(`/admin/users/${userId}/business-account`, {
      method: "PUT",
      token,
      body: data,
    }),

  adminSetAutoBump: (token, userId, data) =>
    request(`/admin/users/${userId}/auto-bump`, {
      method: "PUT",
      token,
      body: data,
    }),

  adminImportPreview: (token, url) =>
    request("/admin/import/preview", {
      method: "POST",
      token,
      body: { url },
    }),

  adminImportCatalog: (token, url, cat) =>
    request("/admin/import/catalog", {
      method: "POST",
      token,
      body: { url, cat },
    }),

  adminListings: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.status) qs.set("status", params.status);
    if (params.q) qs.set("q", params.q);
    if (params.cat) qs.set("cat", params.cat);
    if (params.owner) qs.set("owner", params.owner);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));

    const query = qs.toString();

    return request(`/admin/listings${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  adminSetListingStatus: (token, listingId, status) =>
    request(`/admin/listings/${listingId}/status`, {
      method: "POST",
      token,
      body: { status },
    }),

  adminAuditLog: (token, params = {}) => {
    const qs = new URLSearchParams();

    if (params.action) qs.set("action", params.action);
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));

    const query = qs.toString();

    return request(`/admin/audit${query ? `?${query}` : ""}`, { token, signal: params.signal });
  },

  moderationListings: (token, status = "pending", { q, limit, offset, signal } = {}) => {
    const params = new URLSearchParams({ status });
    if (q) params.set("q", q);
    if (limit) params.set("limit", limit);
    if (offset) params.set("offset", offset);
    return request(`/moderation/listings?${params}`, { token, signal });
  },

  moderationApproveListing: (
    token,
    listingId
  ) =>
    request(
      `/moderation/listings/${listingId}/approve`,
      {
        method: "POST",
        token,
      }
    ),

  moderationRejectListing: (
    token,
    listingId,
    reason
  ) =>
    request(
      `/moderation/listings/${listingId}/reject`,
      {
        method: "POST",
        token,
        body: {
          reason,
        },
      }
    ),

  moderationReports: (token, status = "pending", { grouped, limit, offset, signal } = {}) => {
    const params = new URLSearchParams({ status });
    if (grouped) params.set("grouped", "1");
    if (limit) params.set("limit", limit);
    if (offset) params.set("offset", offset);
    return request(`/moderation/reports?${params}`, { token, signal });
  },

  moderationReviewReport: (token, reportId) =>
    request(`/moderation/reports/${reportId}/review`, {
      method: "POST",
      token,
    }),

  moderationDismissReport: (token, reportId) =>
    request(`/moderation/reports/${reportId}/dismiss`, {
      method: "POST",
      token,
    }),

  moderationReportDeleteListing: (token, reportId) =>
    request(`/moderation/reports/${reportId}/delete-listing`, {
      method: "POST",
      token,
    }),

  moderationReportBlockOwner: (token, reportId) =>
    request(`/moderation/reports/${reportId}/block-owner`, {
      method: "POST",
      token,
    }),

  moderationQueueCount: (token, { reports = false, signal } = {}) =>
    request(reports ? "/moderation/queue-count?reports=1" : "/moderation/queue-count", { token, signal }),

  moderationStats: (token, signal) => request("/moderation/stats", { token, signal }),

  moderationApproveAppeal: (token, listingId) =>
    request(`/moderation/listings/${listingId}/appeal/approve`, {
      method: "POST",
      token,
    }),

  moderationRejectAppeal: (token, listingId, reason) =>
    request(`/moderation/listings/${listingId}/appeal/reject`, {
      method: "POST",
      token,
      body: { reason },
    }),

  listingAppeal: (token, listingId, text) =>
    request(`/listings/${listingId}/appeal`, {
      method: "POST",
      token,
      body: { text },
    }),

  siteSettings: () => request("/settings"),

  businessSupportContact: () => request("/settings/business-support"),

  sitePolicy: () => request("/settings/policy"),

  adminAnalytics: (token, days = 30, signal) =>
    request(`/admin/analytics?days=${encodeURIComponent(days)}`, { token, signal }),

  adminGetSettings: (token) =>
    request("/admin/settings", { token }),

  adminUpdateSettings: (token, body) =>
    request("/admin/settings", {
      method: "PUT",
      token,
      body,
    }),

  adminExport: async (token, type, params = {}) => {
    const headers = {};

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const qs = new URLSearchParams();

    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);

    const query = qs.toString();
    const url = `${API}/admin/export/${encodeURIComponent(type)}${query ? `?${query}` : ""}`;

    const res = await fetch(url, {
      headers,
    });

    if (!res.ok) {
      let message = "Export failed";

      try {
        const data = await res.json();
        message = data.error || message;
      } catch {
        // ignore
      }

      throw new Error(message);
    }

    downloadBlob(await res.blob(), `${type}.csv`);
  },
};

export const API_BASE = API;
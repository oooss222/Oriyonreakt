import React from "react";
import AdminSheetDialog from "./AdminSheetDialog";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import {
  X,
  ExternalLink,
  Ban,
  Unlock,
  Mail,
  Phone,
  Clock,
  Wallet,
  BadgeCheck,
  Building2,
  Smartphone,
  RefreshCw,
} from "lucide-react";
import { api } from "../../lib/api";
import { useI18n } from "../../i18n";
import {
  ROLES,
  getWalletTypeLabels,
  getId,
  roleLabel,
  roleBadgeClass,
  canManageUser,
  formatRegistrationDevice,
} from "../../lib/adminUtils";

export default function UserDetailModal({
  token,
  userId,
  currentUser,
  readOnly = false,
  onClose,
  onUserUpdated,
}) {
  const { t, lang } = useI18n();
  const numberLocale = lang === "en" ? "en-US" : lang === "tg" ? "tg-TJ" : "ru-RU";
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [detail, setDetail] = React.useState(null);
  const [adjustAmount, setAdjustAmount] = React.useState("");
  const [adjustDescription, setAdjustDescription] = React.useState("");
  const [adjustLoading, setAdjustLoading] = React.useState(false);
  const [actionLoading, setActionLoading] = React.useState(false);
  const [actionError, setActionError] = React.useState("");
  const [walletError, setWalletError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const isSuperAdmin = (currentUser?.role || "user") === "super_admin";

  const load = React.useCallback(async () => {
    if (!userId) return;

    try {
      setLoading(true);
      setError("");

      const data = await api.adminGetUser(token, userId);
      setDetail(data);
    } catch (e) {
      setError(e.message || t("admin.userDetail.loadError"));
    } finally {
      setLoading(false);
    }
  }, [token, userId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const user = detail?.user;
  const listings = detail?.listings || {};
  const transactions = detail?.transactions || [];
  const manageable = user ? canManageUser(currentUser, user) : false;

  const changeRole = async (nextRole) => {
    if (!isSuperAdmin || !user || !manageable || readOnly || actionLoading) return;

    const ok = confirm(
      t("admin.userDetail.roleChangeConfirm", {
        email: user.email,
        role: roleLabel(nextRole),
      })
    );
    if (!ok) return;

    try {
      setActionLoading(true);
      setActionError("");
      setNotice("");
      const updated = await api.adminSetUserRole(token, getId(user), nextRole);
      setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onUserUpdated?.(updated);
      setNotice(t("admin.shell.saved"));
    } catch (e) {
      setActionError(e.message || t("admin.userDetail.roleChangeError"));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleBlock = async () => {
    if (!user || !manageable || readOnly || actionLoading) return;

    const ok = confirm(
      user.isBlocked
        ? t("admin.users.unblockConfirm", { email: user.email })
        : t("admin.users.blockConfirm", { email: user.email })
    );
    if (!ok) return;

    try {
      setActionLoading(true);
      setActionError("");
      setNotice("");
      const updated = user.isBlocked
        ? await api.adminUnblockUser(token, getId(user))
        : await api.adminBlockUser(token, getId(user));

      setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onUserUpdated?.(updated);
      setNotice(t("admin.shell.saved"));
    } catch (e) {
      setActionError(e.message || t("admin.userDetail.blockError"));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleBusinessVerify = async () => {
    if (!user || user.sellerType !== "company" || readOnly || actionLoading) return;

    const nextVerified = !user.businessVerified;
    const companyName = user.companyName || user.name;

    const ok = confirm(
      nextVerified
        ? t("admin.userDetail.verifyConfirm", { company: companyName })
        : t("admin.userDetail.unverifyConfirm", { company: companyName })
    );

    if (!ok) return;

    try {
      setActionLoading(true);
      setActionError("");
      setNotice("");
      const updated = await api.adminVerifyBusiness(
        token,
        getId(user),
        nextVerified
      );

      setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onUserUpdated?.(updated);
      setNotice(t("admin.shell.saved"));
    } catch (e) {
      setActionError(e.message || t("admin.userDetail.verifyError"));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleBusinessAccount = async () => {
    if (!user || readOnly || actionLoading) return;

    if (user.sellerType === "company") {
      const ok = confirm(
        t("admin.userDetail.disableBusinessConfirm", {
          company: user.companyName || user.name,
        })
      );
      if (!ok) return;

      try {
        setActionLoading(true);
        setActionError("");
        setNotice("");
        const updated = await api.adminSetBusinessAccount(token, getId(user), {
          sellerType: "private",
        });
        setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
        onUserUpdated?.(updated);
        setNotice(t("admin.shell.saved"));
      } catch (e) {
        setActionError(e.message || t("admin.userDetail.disableBusinessError"));
      } finally {
        setActionLoading(false);
      }
      return;
    }

    const companyName = prompt(
      t("admin.userDetail.companyNamePrompt"),
      user.companyName || user.name || ""
    );

    if (companyName === null) return;

    if (!String(companyName).trim()) {
      alert(t("admin.userDetail.companyNameRequired"));
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");
      setNotice("");
      const updated = await api.adminSetBusinessAccount(token, getId(user), {
        sellerType: "company",
        companyName: String(companyName).trim(),
      });
      setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onUserUpdated?.(updated);
      setNotice(t("admin.shell.saved"));
    } catch (e) {
      setActionError(e.message || t("admin.userDetail.enableBusinessError"));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleAutoBump = async () => {
    if (!isSuperAdmin || !user || user.sellerType !== "company" || readOnly || actionLoading) {
      return;
    }

    const nextEnabled = !user.listingAutoBumpEnabled;
    const companyName = user.companyName || user.name;

    if (nextEnabled) {
      const rawInterval = window.prompt(
        t("admin.userDetail.autoBumpIntervalPrompt"),
        String(user.listingAutoBumpIntervalHours || 24)
      );

      if (rawInterval === null) return;

      const intervalHours = Number(String(rawInterval).replace(",", "."));

      if (!Number.isFinite(intervalHours) || intervalHours <= 0) {
        alert(t("admin.userDetail.autoBumpIntervalInvalid"));
        return;
      }

      const ok = confirm(
        t("admin.userDetail.connectAutoBumpConfirm", { company: companyName })
      );
      if (!ok) return;

      try {
        setActionLoading(true);
        setActionError("");
        setNotice("");
        const updated = await api.adminSetAutoBump(token, getId(user), {
          enabled: true,
          intervalHours,
        });
        setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
        onUserUpdated?.(updated);
        setNotice(t("admin.shell.saved"));
      } catch (e) {
        setActionError(e.message || t("admin.userDetail.autoBumpError"));
      } finally {
        setActionLoading(false);
      }
      return;
    }

    const ok = confirm(
      t("admin.userDetail.disconnectAutoBumpConfirm", { company: companyName })
    );
    if (!ok) return;

    try {
      setActionLoading(true);
      setActionError("");
      setNotice("");
      const updated = await api.adminSetAutoBump(token, getId(user), {
        enabled: false,
      });
      setDetail((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onUserUpdated?.(updated);
      setNotice(t("admin.shell.saved"));
    } catch (e) {
      setActionError(e.message || t("admin.userDetail.autoBumpError"));
    } finally {
      setActionLoading(false);
    }
  };

  const adjustWallet = async (sign) => {
    if (!isSuperAdmin || !user || readOnly || adjustLoading || actionLoading) return;

    const value = Number(String(adjustAmount).replace(",", "."));

    if (!Number.isFinite(value) || value <= 0) {
      setWalletError(t("admin.userDetail.invalidAmount"));
      return;
    }

    const amount = sign * value;

    const ok = confirm(
      sign > 0
        ? t("admin.userDetail.creditConfirm", { amount: value, email: user.email })
        : t("admin.userDetail.debitConfirm", { amount: value, email: user.email })
    );
    if (!ok) return;

    try {
      setAdjustLoading(true);
      setWalletError("");
      setNotice("");
      const result = await api.adminAdjustUserWallet(
        token,
        getId(user),
        amount,
        adjustDescription.trim()
      );

      setDetail((prev) => ({
        ...prev,
        user: { ...prev.user, ...result.user },
        transactions: result.transactions,
      }));
      onUserUpdated?.(result.user);
      setNotice(t("admin.shell.saved"));
      setAdjustAmount("");
      setAdjustDescription("");
    } catch (e) {
      setWalletError(e.message || t("admin.userDetail.walletAdjustError"));
    } finally {
      setAdjustLoading(false);
    }
  };

  const listingStatusLabel = {
    approved: t("admin.userDetail.listingsApproved"),
    pending: t("admin.userDetail.listingsPending"),
    rejected: t("admin.userDetail.listingsRejected"),
    sold: t("admin.userDetail.listingsSold"),
    archived: t("admin.userDetail.listingsArchived"),
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AdminSheetDialog labelId="user-detail-modal-title" onClose={() => { if (!actionLoading && !adjustLoading) onClose(); }} large>
        <div className="sheet__handle sm:hidden" aria-hidden="true" />

        <div className="sheet__header">
          <div className="min-w-0">
            <h3 id="user-detail-modal-title" className="text-lg font-bold text-ink">
              {t("admin.userDetail.title")}
            </h3>
            <p className="mt-1 text-sm text-ink-500">
              {readOnly
                ? t("admin.userDetail.subtitleReadOnly")
                : t("admin.userDetail.subtitleFull")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            disabled={actionLoading || adjustLoading}
            className="btn-ghost p-2"
            aria-label={t("common.close")}
          >
            <X size={18} />
          </button>
        </div>

        <div className="sheet__body space-y-5 pb-5">
          {loading && (
            <div className="text-sm text-ink-500 animate-pulse">{t("common.loading")}</div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn-secondary mt-2" onClick={load}>{t("admin.shell.retry")}</button>
            </div>
          )}

          {!loading && user && (
            <>
              <div className="admin-panel space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xl font-bold">{user.name || t("admin.users.noName")}</div>
                    <div className="mt-1 text-sm text-ink-500">ID: {getId(user)}</div>
                  </div>

                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${roleBadgeClass(
                      user.role
                    )}`}
                  >
                    {roleLabel(user.role)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <Mail size={16} className="text-ink-400" />
                    {user.email}
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone size={16} className="text-ink-400" />
                    {user.phone || t("admin.users.noPhone")}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-ink-400" />
                    {t("admin.userDetail.registeredAt")}:{" "}
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleString(numberLocale)
                      : "—"}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-ink-400" />
                    {t("admin.userDetail.lastSeenAt")}:{" "}
                    {user.lastSeen
                      ? new Date(user.lastSeen).toLocaleString(numberLocale)
                      : "—"}
                  </div>
                  {isSuperAdmin ? (
                    <div className="space-y-1 rounded-xl border border-ink/10 bg-white p-3 text-sm sm:col-span-2">
                      <div className="inline-flex items-center gap-1 font-semibold text-ink-800">
                        <Smartphone size={15} />
                        {t("admin.userDetail.registrationDevice")}
                      </div>
                      <div>{formatRegistrationDevice(user)}</div>
                      {user.registrationUserAgent ? (
                        <div className="break-all text-xs text-ink-500">
                          {user.registrationUserAgent}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {user.sellerType === "company" && (
                    <div className="space-y-1 rounded-xl border border-lagoon/20 bg-lagoon-50 p-3 text-sm sm:col-span-2">
                      <div className="inline-flex items-center gap-1 font-semibold text-lagoon-800">
                        <Building2 size={15} />
                        {user.companyName || t("admin.users.accountBusiness")}
                      </div>
                      {user.companyDescription && (
                        <p className="text-ink-600">{user.companyDescription}</p>
                      )}
                      <div className="text-xs text-ink-500">
                        {user.businessVerified
                          ? t("admin.userDetail.verifiedBusiness")
                          : t("admin.userDetail.awaitingVerification")}
                        {" · "}
                        {user.listingAutoBumpEnabled
                          ? t("admin.userDetail.autoBumpOn")
                          : t("admin.userDetail.autoBumpOff")}
                      </div>
                    </div>
                  )}
                </div>

                {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
                {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/seller/${getId(user)}`}
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={16} />
                    {t("admin.userDetail.publicPage")}
                  </Link>

                  {!readOnly && (
                    <button
                      type="button"
                      disabled={!manageable || actionLoading || adjustLoading}
                      onClick={toggleBlock}
                      className={`btn btn-sm disabled:opacity-40 ${
                        user.isBlocked
                          ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          : "border-red-200 text-red-700 hover:bg-red-50"
                      }`}
                    >
                      {user.isBlocked ? <Unlock size={16} /> : <Ban size={16} />}
                      {user.isBlocked ? t("admin.users.unblock") : t("admin.users.block")}
                    </button>
                  )}

                  {!readOnly && user.sellerType === "company" && (
                    <button
                      type="button"
                      disabled={actionLoading || adjustLoading}
                      onClick={toggleBusinessVerify}
                      className={`btn btn-sm disabled:opacity-40 ${
                        user.businessVerified
                          ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      <BadgeCheck size={16} />
                      {user.businessVerified
                        ? t("admin.userDetail.removeVerification")
                        : t("admin.userDetail.verifyBusiness")}
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      disabled={actionLoading || adjustLoading}
                      onClick={toggleBusinessAccount}
                      className={`btn btn-sm disabled:opacity-40 ${
                        user.sellerType === "company"
                          ? "border-red-200 text-red-700 hover:bg-red-50"
                          : "border-lagoon-200 text-lagoon-700 hover:bg-lagoon-50"
                      }`}
                    >
                      <Building2 size={16} />
                      {user.sellerType === "company"
                        ? t("admin.userDetail.disableBusiness")
                        : t("admin.userDetail.enableBusiness")}
                    </button>
                  )}

                  {isSuperAdmin && !readOnly && user.sellerType === "company" && (
                    <button
                      type="button"
                      disabled={actionLoading || adjustLoading}
                      onClick={toggleAutoBump}
                      className={`btn btn-sm disabled:opacity-40 ${
                        user.listingAutoBumpEnabled
                          ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                          : "border-sun/30 text-sun-700 hover:bg-sun-50"
                      }`}
                    >
                      <RefreshCw size={16} />
                      {user.listingAutoBumpEnabled
                        ? t("admin.userDetail.disconnectAutoBump")
                        : t("admin.userDetail.connectAutoBump")}
                    </button>
                  )}
                </div>

                {isSuperAdmin && !readOnly && manageable && (
                  <div>
                    <div className="mb-1 text-sm font-medium">{t("admin.userDetail.roleLabel")}</div>
                    <select
                      aria-label={t("admin.userDetail.roleLabel")}
                      value={user.role || "user"}
                      disabled={actionLoading || adjustLoading}
                      onChange={(e) => changeRole(e.target.value)}
                      className="input h-10"
                    >
                      {ROLES.map((item) => (
                        <option key={item} value={item}>
                          {roleLabel(item)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <h4 className="mb-3 font-semibold">{t("admin.sections.listings")}</h4>
                <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-3">
                  <div className="admin-stat">
                    <div className="admin-stat__label">{t("admin.userDetail.total")}</div>
                    <div className="admin-stat__value text-xl">{listings.total || 0}</div>
                  </div>
                  {Object.entries(listingStatusLabel).map(([key, label]) => (
                    <div key={key} className="admin-stat">
                      <div className="admin-stat__label">{label}</div>
                      <div className="admin-stat__value text-xl">{listings[key] || 0}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-panel space-y-4 p-4">
                <div className="flex items-center gap-2">
                  <Wallet size={18} className="text-sun-700" />
                  <h4 className="font-semibold">{t("admin.userDetail.wallet")}</h4>
                </div>

                <div className="text-2xl font-bold text-sun-700">
                  {Number(user.walletBalance || 0).toLocaleString(numberLocale)} TJS
                </div>

                {isSuperAdmin && !readOnly && (
                  <div className="space-y-3 rounded-xl border border-ink/10 bg-mist/60 p-3">
                    <div className="text-sm font-medium">{t("admin.userDetail.balanceAdjustment")}</div>
                    {walletError && <p role="alert" className="text-sm text-red-700">{walletError}</p>}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input
                        value={adjustAmount}
                        onChange={(e) =>
                          setAdjustAmount(e.target.value.replace(/[^\d.,]/g, ""))
                        }
                        placeholder={t("admin.userDetail.amountPlaceholder")}
                        className="input h-10"
                      />
                      <input
                        value={adjustDescription}
                        onChange={(e) => setAdjustDescription(e.target.value)}
                        placeholder={t("admin.userDetail.commentPlaceholder")}
                        className="input h-10"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={adjustLoading || actionLoading}
                        onClick={() => adjustWallet(1)}
                        className="btn btn-lagoon btn-sm disabled:opacity-60"
                      >
                        {t("admin.userDetail.credit")}
                      </button>
                      <button
                        type="button"
                        disabled={adjustLoading || actionLoading}
                        onClick={() => adjustWallet(-1)}
                        className="btn btn-danger btn-sm disabled:opacity-60"
                      >
                        {t("admin.userDetail.debit")}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 text-sm font-medium">{t("admin.userDetail.transactionHistory")}</div>
                  {transactions.length === 0 ? (
                    <div className="text-sm text-ink-500">{t("admin.userDetail.noTransactions")}</div>
                  ) : (
                    <div className="max-h-56 space-y-2 overflow-y-auto">
                      {transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-ink/10 bg-white p-3 text-sm"
                        >
                          <div>
                            <div className="font-medium">
                              {getWalletTypeLabels()[tx.type] || tx.type}
                            </div>
                            {tx.description && (
                              <div className="text-ink-500">{tx.description}</div>
                            )}
                            <div className="mt-1 text-xs text-ink-400">
                              {tx.createdAt
                                ? new Date(tx.createdAt).toLocaleString(numberLocale)
                                : "—"}
                            </div>
                          </div>
                          <div
                            className={`whitespace-nowrap font-bold ${
                              Number(tx.amount) >= 0
                                ? "text-emerald-700"
                                : "text-red-700"
                            }`}
                          >
                            {Number(tx.amount) >= 0 ? "+" : ""}
                            {Number(tx.amount).toLocaleString(numberLocale)} TJS
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
    </AdminSheetDialog>,
    document.body
  );
}

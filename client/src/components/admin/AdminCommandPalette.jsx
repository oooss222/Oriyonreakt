import React from "react";
import { Search, X } from "lucide-react";
import { api } from "../../lib/api";
import { useAdminData } from "../../lib/useAdminData";
import { canAccessAdmin, getId } from "../../lib/adminUtils";

export default function AdminCommandPalette({
  open,
  onClose,
  sections,
  token,
  role,
  t,
  onOpen,
}) {
  return open ? (
    <CommandDialog onClose={onClose} sections={sections} token={token} role={role} t={t} onOpen={onOpen} />
  ) : null;
}

function CommandDialog({ onClose, sections, token, role, t, onOpen }) {
  const dialogRef = React.useRef(null);
  const [query, setQuery] = React.useState("");
  const needle = query.trim();
  const lowered = needle.toLowerCase();
  const searchRecords = canAccessAdmin(role) && needle.length >= 2;
  const request = React.useCallback((signal) => Promise.allSettled([
    api.adminUsers(token, { q: needle, limit: 5, signal }),
    api.adminListings(token, { q: needle, limit: 5, signal }),
    api.adminAds(token, { q: needle, limit: 5, signal }),
  ]), [needle, token]);
  const { data, refreshing: busy, refresh } = useAdminData(request, { delay: 250, enabled: searchRecords });
  const [userData, listingData, adData] = data || [];
  const users = userData?.value?.items || [];
  const listings = listingData?.value || [];
  const campaigns = adData?.value || [];

  React.useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const sectionHits = sections.filter((item) =>
    t(item.labelKey).toLowerCase().includes(lowered)
  );

  return (
    <dialog
      ref={dialogRef}
      className="admin-palette__panel"
      aria-label={t("admin.shell.searchLabel")}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div>
        <div className="admin-palette__search">
          <Search size={16} aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("admin.shell.searchPlaceholder")}
            aria-label={t("admin.shell.searchLabel")}
          />
          <button type="button" className="admin-icon-button" onClick={onClose} aria-label={t("common.close")}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="admin-palette__results">
          <ResultGroup title={t("admin.shell.groupSections")}>
            {sectionHits.length === 0 ? (
              <Empty>{t("admin.shell.empty")}</Empty>
            ) : (
              sectionHits.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="admin-palette__hit"
                  onClick={() => onOpen(item.id)}
                >
                  {t(item.labelKey)}
                </button>
              ))
            )}
          </ResultGroup>
          {searchRecords && (
            <>
              <ResultGroup title={t("admin.sections.users")}>
                {users.map((user) => (
                  <button
                    key={getId(user)}
                    type="button"
                    className="admin-palette__hit"
                    onClick={() => onOpen("users", { user: getId(user) })}
                  >
                    <strong>{user.name || user.phone || user.email || getId(user)}</strong>
                    <span>{user.phone || user.email || getId(user)}</span>
                  </button>
                ))}
                {!busy && users.length === 0 && (
                  userData?.status === "rejected"
                    ? <button type="button" className="admin-palette__hit text-red-700" onClick={refresh}>{t("admin.shell.searchFailed")}</button>
                    : <Empty>{t("admin.shell.empty")}</Empty>
                )}
              </ResultGroup>
              <ResultGroup title={t("admin.sections.listings")}>
                {listings.map((item) => (
                  <button
                    key={getId(item)}
                    type="button"
                    className="admin-palette__hit"
                    onClick={() => onOpen("listings", { q: getId(item) })}
                  >
                    <strong>{item.title || t("admin.listings.untitled")}</strong>
                    <span>{getId(item)}</span>
                  </button>
                ))}
                {!busy && listings.length === 0 && (
                  listingData?.status === "rejected"
                    ? <button type="button" className="admin-palette__hit text-red-700" onClick={refresh}>{t("admin.shell.searchFailed")}</button>
                    : <Empty>{t("admin.shell.empty")}</Empty>
                )}
              </ResultGroup>
              <ResultGroup title={t("admin.sections.ads")}>
                {campaigns.map((item) => (
                  <button
                    key={getId(item)}
                    type="button"
                    className="admin-palette__hit"
                    onClick={() => onOpen("ads", { q: getId(item) })}
                  >
                    <strong>{item.title || getId(item)}</strong>
                    <span>{item.advertiser || item.placement}</span>
                  </button>
                ))}
                {!busy && campaigns.length === 0 && (
                  adData?.status === "rejected"
                    ? <button type="button" className="admin-palette__hit text-red-700" onClick={refresh}>{t("admin.shell.searchFailed")}</button>
                    : <Empty>{t("admin.shell.empty")}</Empty>
                )}
              </ResultGroup>
            </>
          )}
          {busy && <p role="status" className="admin-palette__busy">{t("admin.shell.searching")}</p>}
        </div>
      </div>
    </dialog>
  );
}

function ResultGroup({ title, children }) {
  return (
    <section className="admin-palette__group">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Empty({ children }) {
  return <p className="admin-palette__empty">{children}</p>;
}

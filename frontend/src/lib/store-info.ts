/**
 * The store's own details as they appear on printed documents (invoice, packing slip, labels).
 * They come from the public store settings (`GET /settings/public`, edited in Admin > Settings): use `useStoreInfo()` from
 * context/StoreSettingsContext.tsx in a component, or `storeInfoFrom(settings, language)` from lib/api/settings.ts anywhere else.
 */

export { storeInfoFrom, type StoreInfo } from "@/lib/api/settings";

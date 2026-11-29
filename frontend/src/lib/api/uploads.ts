/**
 * Customer image uploads (`POST /uploads`, docs/API_CONTRACT.md §5.9): review photos and support attachments.
 * The returned `id` goes into the owning request (`image_ids`, `attachments`). Staff uploads live in admin-catalog.ts.
 */

import { api } from "./client";

export interface CustomerUpload {
  id: string;
  path: string;
  url: string;
  width: number;
  height: number;
  size: number;
  mime: string;
}

export type CustomerUploadPurpose = "review" | "support" | "return";

export const UPLOAD_MAX_MB = 5;
export const UPLOAD_MIME = ["image/jpeg", "image/png", "image/webp"];

/** Why a file is refused before it is sent, or null when it is fine. The server checks again by content. */
export function uploadProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!UPLOAD_MIME.includes(file.type)) return "type";
  if (file.size > UPLOAD_MAX_MB * 1024 * 1024) return "size";
  return null;
}

export const customerUploads = {
  upload(file: File, purpose: CustomerUploadPurpose): Promise<CustomerUpload> {
    const formData = new FormData();
    formData.set("file", file);
    formData.set("purpose", purpose);
    return api.post<CustomerUpload>("/uploads", undefined, { auth: "customer", formData });
  },
};

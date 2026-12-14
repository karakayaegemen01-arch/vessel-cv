import type { DocumentExtraction, DocumentTypeCode } from "@/domain/types";

/** Belgeden otomatik okunan bilgiler. Boş alanlar okunamamıştır; low listesindekiler kontrol edilmeli. */
export interface ExtractedDocument extends DocumentExtraction {
  type?: DocumentTypeCode;
  title?: string;
  documentNo?: string;
  issuedAt?: string;
  expiresAt?: string | null;
  issuingAuthority?: string;
}

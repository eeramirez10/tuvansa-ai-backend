import { DocumentTextDto } from "../dtos/document-text.dto";

export interface SupplierQuoteExtractedItem {
  lineNumber: string | null;
  supplierProductCode: string | null;
  alternateCodes: string[];
  description: string;
  quantity: number | null;
  unit: string | null;
  listUnitPrice: number | null;
  discountPct: number | null;
  netUnitPrice: number | null;
  subtotal: number | null;
  brand: string | null;
  origin: string | null;
  deliveryTime: string | null;
  availableDate: string | null;
  minimumQuantity: number | null;
  confidence: number;
  requiresReview: boolean;
  evidence: string | null;
}

export interface SupplierQuoteExtraction {
  fileName: string;
  supplier: {
    name: string | null;
    taxId: string | null;
    state: string | null;
    contactName: string | null;
    email: string | null;
    phone: string | null;
    confidence: number;
    evidence: string | null;
  };
  header: {
    reference: string | null;
    quoteDate: string | null;
    validUntil: string | null;
    currency: "MXN" | "USD" | null;
    exchangeRate: number | null;
    paymentTerms: string | null;
    deliveryTerms: string | null;
  };
  totals: {
    subtotal: number | null;
    discount: number | null;
    freight: number | null;
    otherCharges: number | null;
    taxIncluded: boolean | null;
    taxRate: number | null;
    tax: number | null;
    total: number | null;
  };
  items: SupplierQuoteExtractedItem[];
  warnings: string[];
  requiresReview: boolean;
}

export interface SupplierQuoteAiExtractorPort {
  extract(document: DocumentTextDto, fileName: string): Promise<SupplierQuoteExtraction>;
}

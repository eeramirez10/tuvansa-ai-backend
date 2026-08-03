export interface QuotedExcelItemPrimitives {
  description_original: string;
  description_normalizada: string;
  cantidad: number | null;
  unidad: string | null;
  precio_vendedor: number | null;
  subtotal: number | null;
  moneda: "MXN" | "USD" | null;
  tiempo_entrega: string | null;
  requiere_revision: boolean;
}

interface QuotedExcelItemProps {
  descriptionOriginal: string;
  descriptionNormalized: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  subtotal: number | null;
  currency: "MXN" | "USD" | null;
  deliveryTime: string | null;
  requiresReview: boolean;
}

export class QuotedExcelItem {
  constructor(private readonly props: QuotedExcelItemProps) {
    if (!props.descriptionOriginal.trim()) {
      throw new Error("La descripción de la partida importada es obligatoria.");
    }
  }

  public toPrimitives(): QuotedExcelItemPrimitives {
    return {
      description_original: this.props.descriptionOriginal.trim(),
      description_normalizada: this.props.descriptionNormalized.trim().toUpperCase(),
      cantidad: this.props.quantity,
      unidad: this.props.unit?.trim() || null,
      precio_vendedor: this.props.unitPrice,
      subtotal: this.props.subtotal,
      moneda: this.props.currency,
      tiempo_entrega: this.props.deliveryTime?.trim() || null,
      requiere_revision: this.props.requiresReview,
    };
  }
}

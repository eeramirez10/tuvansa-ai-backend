interface QuotedExcelAiRawItemProps {
  descriptionOriginal: string | null;
  descriptionNormalized: string | null;
  quantity: number | string | null;
  unit: string | null;
  unitPrice: number | string | null;
  subtotal: number | string | null;
  currency: string | null;
  deliveryTime: string | null;
  requiresReview: boolean;
}

export class QuotedExcelAiRawItemDto {
  private constructor(private readonly props: QuotedExcelAiRawItemProps) {}

  public static fromUnknown(value: unknown): QuotedExcelAiRawItemDto {
    if (!value || typeof value !== "object") {
      throw new Error("Cada partida importada debe ser un objeto.");
    }

    const row = value as Record<string, unknown>;
    return new QuotedExcelAiRawItemDto({
      descriptionOriginal: typeof row.description_original === "string" ? row.description_original : null,
      descriptionNormalized: typeof row.description_normalizada === "string" ? row.description_normalizada : null,
      quantity: QuotedExcelAiRawItemDto.numberLike(row.cantidad),
      unit: typeof row.unidad === "string" ? row.unidad : null,
      unitPrice: QuotedExcelAiRawItemDto.numberLike(row.precio_vendedor),
      subtotal: QuotedExcelAiRawItemDto.numberLike(row.subtotal),
      currency: typeof row.moneda === "string" ? row.moneda : null,
      deliveryTime: typeof row.tiempo_entrega === "string" ? row.tiempo_entrega : null,
      requiresReview: row.requiere_revision === true,
    });
  }

  private static numberLike(value: unknown): number | string | null {
    return typeof value === "number" || typeof value === "string" ? value : null;
  }

  public getDescriptionOriginal() { return this.props.descriptionOriginal; }
  public getDescriptionNormalized() { return this.props.descriptionNormalized; }
  public getQuantity() { return this.props.quantity; }
  public getUnit() { return this.props.unit; }
  public getUnitPrice() { return this.props.unitPrice; }
  public getSubtotal() { return this.props.subtotal; }
  public getCurrency() { return this.props.currency; }
  public getDeliveryTime() { return this.props.deliveryTime; }
  public getRequiresReview() { return this.props.requiresReview; }
}

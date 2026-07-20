import { QuotedExcelAiRawItemDto } from "./quoted-excel-ai-raw-item.dto";

export class QuotedExcelAiRawResponseDto {
  private constructor(private readonly items: QuotedExcelAiRawItemDto[]) {}

  public static fromUnknown(value: unknown): QuotedExcelAiRawResponseDto {
    if (!value || typeof value !== "object") {
      throw new Error("La respuesta de importación debe ser un objeto JSON.");
    }
    const body = value as Record<string, unknown>;
    if (!Array.isArray(body.items)) {
      throw new Error("La respuesta de importación debe incluir un arreglo items.");
    }
    return new QuotedExcelAiRawResponseDto(body.items.map(QuotedExcelAiRawItemDto.fromUnknown));
  }

  public getItems(): QuotedExcelAiRawItemDto[] {
    return [...this.items];
  }
}

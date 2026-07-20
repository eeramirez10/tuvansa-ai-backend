import { QuotedExcelItem } from "./quoted-excel-item.entity";

export class QuotedExcelExtractionResult {
  constructor(private readonly items: QuotedExcelItem[]) {}

  public getItems(): QuotedExcelItem[] {
    return [...this.items];
  }
}

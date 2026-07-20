import { QuotedExcelItem } from "../entities/quoted-excel-item.entity";

interface ExtractQuotedExcelResponseDtoProps {
  fileName: string;
  items: QuotedExcelItem[];
}

export class ExtractQuotedExcelResponseDto {
  constructor(private readonly props: ExtractQuotedExcelResponseDtoProps) {}

  public toJSON() {
    return {
      file_name: this.props.fileName,
      file_type: "xlsx" as const,
      import_type: "quoted_excel" as const,
      items_count: this.props.items.length,
      items: this.props.items.map((item) => item.toPrimitives()),
    };
  }
}

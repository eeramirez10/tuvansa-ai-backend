export class SuggestQuoteCatalogCodeResponseDto {
  constructor(public readonly code: string) {}

  toJSON(): { code: string } {
    return { code: this.code };
  }
}

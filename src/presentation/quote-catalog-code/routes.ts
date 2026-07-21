import { Router } from "express";
import { QuoteCatalogCodeController } from "./controller";

export class QuoteCatalogCodeRoutes {
  constructor(private readonly controller: QuoteCatalogCodeController) {}

  build(): Router {
    const router = Router();
    router.post("/quote-catalogs/suggest-code", this.controller.suggest);
    return router;
  }
}

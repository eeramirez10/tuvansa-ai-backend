import { Router } from "express";
import { TechnicalDataController } from "./controller";

export class TechnicalDataRoutes {
  constructor(private readonly controller: TechnicalDataController) {}

  build(): Router {
    const router = Router();
    router.post("/procurement/technical-data/suggest", this.controller.suggest);
    router.post("/procurement/technical-data/suggest-batch", this.controller.suggestBatch);
    return router;
  }
}

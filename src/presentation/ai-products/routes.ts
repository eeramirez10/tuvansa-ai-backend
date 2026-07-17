import { Router } from "express";
import { AiProductsController } from "./controller";

export class AiProductsRoutes {
  constructor(private readonly controller: AiProductsController) {}

  public build(): Router {
    const router = Router();
    router.post("/ai/products/similar", this.controller.searchSimilar);
    router.post("/ai/products/similar-v2", this.controller.searchSimilarV2);
    router.post("/ai/products/similar-v2/semantic", this.controller.searchSimilarV2Semantic);
    return router;
  }
}

import { Request, Response, Router } from "express";

const healthRouter = Router();

/**
 * GET /api/health
 * Confirms that the RuralConnect API server is running.
 */
healthRouter.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "RuralConnect API is running",
  });
});

export default healthRouter;

import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tradesRouter from "./trades";
import signalsRouter from "./signals";
import portfolioRouter from "./portfolio";
import marketRouter from "./market";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tradesRouter);
router.use(signalsRouter);
router.use(portfolioRouter);
router.use(marketRouter);
router.use(dashboardRouter);

export default router;

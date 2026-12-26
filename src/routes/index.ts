import { Router } from "express";
import amenityRouter from "../modules/amenities/amenity.routes";
import authRouter from "../modules/auth/auth.routes";
import {
  publicPropertyRouter,
  sellerPropertyRouter,
} from "../modules/properties/property.routes";
import locationRouter from "../modules/locations/location.routes";
import {
  publicMediaRouter,
  sellerMediaRouter,
} from "../modules/media/media.routes";
import documentRouter from "../modules/documents/document.routes";
import reportRouter from "../modules/reports/report.routes";
import userRouter from "../modules/users/user.routes";
import uploadRouter from "../modules/uploads/upload.routes";

const router = Router();

router.use("/amenities", amenityRouter);
router.use("/auth", authRouter);
router.use("/locations", locationRouter);
router.use("/media", publicMediaRouter);
router.use("/seller", sellerMediaRouter);
router.use("/seller", documentRouter);
router.use("/users", userRouter);
router.use("/uploads", uploadRouter);
router.use("/properties", reportRouter);
router.use("/properties", publicPropertyRouter);
router.use("/seller/properties", sellerPropertyRouter);

export default router;
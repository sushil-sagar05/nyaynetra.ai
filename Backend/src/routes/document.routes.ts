import express from "express";
import { upload } from "../middlewares/multer.middleware";
import documentController from "../controllers/document.controller";
import authUser from "../middlewares/auth.middleware";
import { limiter } from "../middlewares/rate-limit.middleware";
import { rateLimitMiddleware } from "../middlewares/rate-limiter"; // Import guest rate limiter

const router = express.Router();

// FIX: Run rateLimitMiddleware BEFORE upload.single to prevent DoS via large files
router.post("/guest/upload", rateLimitMiddleware, upload.single("document"), documentController.uploadDocument);

router.post("/upload", authUser, limiter, upload.single("document"), documentController.uploadDocument);

router.get("/get-documents", authUser, documentController.getAllUploadedDocument);
router.get("/get-documents/:id", authUser, documentController.getDocumentById);
router.delete("/get-documents/:id", authUser, documentController.deleteDocument);

export default router;

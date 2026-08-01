import AnalysisModel from "../models/analysis.model";
import { Response, Request } from "express";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { User } from "../models/user.model";
import DocumentModel from "../models/document.model";
import axios from "axios";
import crypto from "crypto";

interface authRequest extends Request {
    user?: User;
}

/** In-flight locks so concurrent requests for the same content share one ML call */
const inflightAnalyses = new Map<string, Promise<any>>();

/** Short-lived cache of ML results by fileHash (covers guest→auth handoff) */
const mlResultCache = new Map<string, { data: any; expiresAt: number }>();
const ML_CACHE_TTL_MS = 30 * 60 * 1000;

const withAnalysisLock = async <T>(key: string, fn: () => Promise<T>): Promise<T> => {
    const existing = inflightAnalyses.get(key);
    if (existing) {
        return existing as Promise<T>;
    }
    const promise = fn().finally(() => {
        inflightAnalyses.delete(key);
    });
    inflightAnalyses.set(key, promise);
    return promise;
};

const stableDocIdFromHash = (fileHash: string): string => {
    return crypto.createHash("sha256").update(fileHash).digest("hex").substring(0, 16);
};

/** Find a completed analysis for any document that shares this fileHash */
const findReusableAnalysis = async (fileHash: string, userId?: string) => {
    const docs = await DocumentModel.find({ fileHash }).select("_id").lean();
    if (!docs.length) return null;

    const docIds = docs.map((d) => d._id);

    if (userId) {
        const own = await AnalysisModel.findOne({
            documentId: { $in: docIds },
            userId,
            flask_doc_id: { $exists: true, $ne: null },
            summary: { $exists: true },
        }).sort({ createdAt: -1 });
        if (own) return own;
    }

    return AnalysisModel.findOne({
        documentId: { $in: docIds },
        flask_doc_id: { $exists: true, $ne: null },
        summary: { $exists: true },
    }).sort({ createdAt: -1 });
};

const performDocumentAnalysis = async (documentUrl: string, docId: string) => {
    if (documentUrl && documentUrl.startsWith("http://")) {
        documentUrl = documentUrl.replace("http://", "https://");
    }

    const hfSpaceUrl = `${process.env.HF_SPACE_URL}/analyze_document_url`;

    const response = await axios.post(
        hfSpaceUrl,
        {
            document_url: documentUrl,
            force_doc_id: docId,
        },
        {
            timeout: 600000,
            headers: {
                Authorization: `Bearer ${process.env.HF_TOKEN}`,
                "Content-Type": "application/json",
            },
        }
    );

    return response.data;
};

/**
 * Single entry point for ML: dedupes by fileHash via in-flight lock + memory cache + DB reuse.
 * Never re-analyzes content that already has vectors / a saved analysis.
 */
const getOrRunDocumentAnalysis = async (fileHash: string, documentUrl: string) => {
    return withAnalysisLock(`hash:${fileHash}`, async () => {
        const mem = mlResultCache.get(fileHash);
        if (mem && mem.expiresAt > Date.now()) {
            console.log(`[ML Cache Hit] fileHash ${fileHash.substring(0, 12)}…`);
            return mem.data;
        }

        const reusable = await findReusableAnalysis(fileHash);
        if (reusable) {
            console.log(
                `[DB Cache Hit] Reusing flask_doc_id ${reusable.flask_doc_id} for fileHash`
            );
            const data = {
                summary: reusable.summary,
                risky_terms: reusable.risky_terms,
                key_clauses: reusable.key_clauses,
                doc_id: reusable.flask_doc_id,
                chat_ready: reusable.chat_ready || false,
                vector_storage: reusable.vector_storage_status || "success",
                total_processing_time: reusable.processing_time,
                chunk_count: reusable.chunk_count || 0,
                extracted_text_length: reusable.extracted_text_length || 0,
                doc_id_source: reusable.doc_id_source || "nodejs_generated",
                from_cache: true,
            };
            mlResultCache.set(fileHash, {
                data,
                expiresAt: Date.now() + ML_CACHE_TTL_MS,
            });
            return data;
        }

        const docId = stableDocIdFromHash(fileHash);

        console.log(`Calling ML with stable doc_id: ${docId}`);
        const analysisData = await performDocumentAnalysis(documentUrl, docId);

        if (
            !analysisData?.summary ||
            !analysisData?.risky_terms ||
            !analysisData?.key_clauses
        ) {
            throw new ApiError(400, "Incomplete analysis received from HF Space");
        }

        const data = { ...analysisData, from_cache: false };
        mlResultCache.set(fileHash, {
            data,
            expiresAt: Date.now() + ML_CACHE_TTL_MS,
        });
        return data;
    });
};

const sanitizeAnalysis = (data: any) => {
    if (!data) return null;
    const obj = data.toObject ? data.toObject() : data;
    const { __v, userId, ...safeData } = obj;
    return safeData;
};

const saveAnalysisForUser = async (
    userId: any,
    documentId: string,
    analysisData: any
) => {
    const newAnalysis = new AnalysisModel({
        userId,
        documentId,
        summary: analysisData.summary,
        risky_terms: analysisData.risky_terms,
        key_clauses: analysisData.key_clauses,
        flask_doc_id: analysisData.doc_id,
        chat_ready: analysisData.chat_ready || false,
        vector_storage_status:
            analysisData.vector_storage === "success" ||
            analysisData.vector_storage_status === "success"
                ? "success"
                : analysisData.from_cache
                  ? "success"
                  : "failed",
        processing_time: analysisData.total_processing_time || analysisData.processing_time,
        chunk_count: analysisData.chunk_count || 0,
        extracted_text_length: analysisData.extracted_text_length || 0,
        doc_id_source: analysisData.doc_id_source || "nodejs_generated",
        analysis_source: "hf_space",
    });

    try {
        return await newAnalysis.save();
    } catch (saveError: any) {
        if (saveError.code === 11000) {
            console.log(
                `[Concurrency] Duplicate analysis detected during save. Fetching the existing analysis.`
            );
            const existing = await AnalysisModel.findOne({
                documentId,
                userId,
            });
            if (existing) return existing;
        }
        throw saveError;
    }
};

const analysis = async (req: authRequest, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            throw new ApiError(400, "No user present");
        }

        const documentId = req.params.documentId;
        if (!documentId) {
            throw new ApiError(400, "No document to analyze");
        }

        const existingAnalysis = await AnalysisModel.findOne({
            documentId: documentId,
            userId: user._id,
        });

        if (existingAnalysis) {
            res
                .status(200)
                .json(
                    new ApiResponse(
                        201,
                        sanitizeAnalysis(existingAnalysis),
                        "Analysis retrieved from cache"
                    )
                );
            return;
        }

        const retrievedDocument = await DocumentModel.findOne({ _id: documentId });
        if (!retrievedDocument) {
            throw new ApiError(404, "Document not found");
        }

        const fileHash = String(retrievedDocument.fileHash);

        // Same user already analyzed this file under another documentId — clone row, skip ML
        const reusableOwn = await findReusableAnalysis(fileHash, String(user._id));
        if (reusableOwn) {
            console.log(
                `[Cache Hit] Cloning own analysis for new document ${documentId}`
            );
            const cloned = await saveAnalysisForUser(user._id, documentId, {
                summary: reusableOwn.summary,
                risky_terms: reusableOwn.risky_terms,
                key_clauses: reusableOwn.key_clauses,
                doc_id: reusableOwn.flask_doc_id,
                chat_ready: reusableOwn.chat_ready,
                vector_storage: reusableOwn.vector_storage_status,
                total_processing_time: reusableOwn.processing_time,
                chunk_count: reusableOwn.chunk_count,
                extracted_text_length: reusableOwn.extracted_text_length,
                doc_id_source: reusableOwn.doc_id_source,
                from_cache: true,
            });
            res
                .status(200)
                .json(
                    new ApiResponse(
                        201,
                        sanitizeAnalysis(cloned),
                        "Analysis retrieved from cache"
                    )
                );
            return;
        }

        const analysisData = await getOrRunDocumentAnalysis(
            fileHash,
            retrievedDocument.ClouinaryUrl
        );

        const savedAnalysisResult = await saveAnalysisForUser(
            user._id,
            documentId,
            analysisData
        );

        console.log(
            `Analysis completed for doc_id: ${savedAnalysisResult.flask_doc_id}`
        );

        res
            .status(200)
            .json(
                new ApiResponse(
                    201,
                    sanitizeAnalysis(savedAnalysisResult),
                    analysisData.from_cache
                        ? "Analysis retrieved from cache"
                        : "Analysis of document generated"
                )
            );
    } catch (error: any) {
        console.error("Analysis error:", error);
        handleAnalysisError(error, res);
    }
};

const guestAnalysis = async (req: Request, res: Response) => {
    try {
        const documentId = req.params.documentId;
        if (!documentId) {
            throw new ApiError(400, "No document to analyze");
        }

        const retrievedDocument = await DocumentModel.findOne({ _id: documentId });
        if (!retrievedDocument) {
            throw new ApiError(404, "Document not found");
        }

        const fileHash = String(retrievedDocument.fileHash);
        const analysisData = await getOrRunDocumentAnalysis(
            fileHash,
            retrievedDocument.ClouinaryUrl
        );

        console.log(` Guest Analysis completed for doc_id: ${analysisData.doc_id}`);
        res.status(200).json(
            new ApiResponse(
                201,
                {
                    summary: analysisData.summary,
                    risky_terms: analysisData.risky_terms,
                    key_clauses: analysisData.key_clauses,
                    doc_id: analysisData.doc_id,
                    total_processing_time: analysisData.total_processing_time,
                    chunk_count: analysisData.chunk_count,
                    extracted_text_length: analysisData.extracted_text_length,
                },
                analysisData.from_cache
                    ? "Guest document analysis retrieved from cache"
                    : "Guest document analyzed successfully"
            )
        );
    } catch (error: any) {
        console.error("Guest analysis error:", error);
        handleAnalysisError(error, res);
    }
};

const getAnalysisById = async (req: authRequest, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            throw new ApiError(400, "No user present");
        }

        const document = req.params.documentId;
        const analyzedDocument = await AnalysisModel.findOne({
            userId: user._id,
            documentId: document,
        });

        if (!analyzedDocument) {
            throw new ApiError(404, "Analysis not found");
        }

        res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    sanitizeAnalysis(analyzedDocument),
                    "Analysis retrieved"
                )
            );
    } catch (error) {
        console.error("Get analysis error:", error);
        if (error instanceof ApiError) {
            res
                .status(error.statusCode)
                .json({ success: false, message: error.message });
            return;
        }
        res.status(500).json(new ApiError(500, "Error getting document"));
    }
};

const chatWithDocumentStream = async (req: authRequest, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            throw new ApiError(400, "No user present");
        }

        const { documentId } = req.params;
        const { message } = req.body;

        if (!message?.trim()) {
            throw new ApiError(400, "Message is required");
        }

        const analysisDoc = await AnalysisModel.findOne({
            userId: user._id,
            documentId: documentId,
        });

        if (!analysisDoc) {
            throw new ApiError(404, "Document analysis not found");
        }

        if (!analysisDoc.chat_ready) {
            throw new ApiError(
                400,
                "Document is not ready for chat. Please wait for analysis to complete."
            );
        }

        const docId = analysisDoc.flask_doc_id;
        if (!docId) {
            throw new ApiError(400, "Document ID not found in analysis");
        }

        res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
        });

        res.write(
            `data: ${JSON.stringify({
                type: "status",
                message: "Processing your question...",
            })}\n\n`
        );

        try {
            const chatResponse = await axios.post(
                `${process.env.HF_SPACE_URL}/chat/stream`,
                {
                    message: message,
                    document_id: docId,
                },
                {
                    responseType: "stream",
                    headers: {
                        Authorization: `Bearer ${process.env.HF_TOKEN}`,
                        "Content-Type": "application/json",
                    },
                }
            );

            req.on("close", () => {
                chatResponse.data.destroy();
            });

            chatResponse.data.pipe(res);
        } catch (error: any) {
            console.error("Chat request error:", error);

            let errorMessage = "Error processing your question";
            if (error.response?.data?.error) {
                errorMessage = error.response.data.error;
            } else if (error.message) {
                errorMessage = error.message;
            }

            res.write(
                `data: ${JSON.stringify({
                    type: "error",
                    message: errorMessage,
                })}\n\n`
            );
            res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
            res.end();
        }
    } catch (error: any) {
        console.error("Streaming chat error:", error.message);
        if (!res.headersSent) {
            res
                .status(500)
                .json({ success: false, message: "Error in streaming chat" });
        }
    }
};

const handleAnalysisError = (error: any, res: Response) => {
    let statusCode = 500;
    let message = "Error analyzing document";

    if (error.response?.status === 400) {
        statusCode = 400;
        message =
            error.response.data.detail || "Invalid request to analysis service";
    } else if (error.response?.status === 500) {
        statusCode = 500;
        message =
            error.response.data?.detail || "Analysis service internal error";
    } else if (error.code === "ECONNABORTED") {
        statusCode = 408;
        message = "Analysis request timed out";
    } else if (error instanceof ApiError) {
        statusCode = error.statusCode;
        message = error.message;
    } else if (error.message) {
        message = error.message;
    }

    res.status(statusCode).json({ success: false, message });
};

const analysisController = {
    analysis,
    getAnalysisById,
    chatWithDocumentStream,
    guestAnalysis,
};

export default analysisController;

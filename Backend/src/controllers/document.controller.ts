import { Request, Response } from "express";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import DocumentModel from "../models/document.model";
import { deleteFromCloudinary, ifFileExists, uploadOnCloudinary } from "../utils/cloudinary";
import { User } from "../models/user.model";
import fs from 'fs'
import crypto from 'crypto'
import SettingModel from "../models/settings.model";
import { saveUserDocument } from "../Services/save.service";
import { guestrateLimiter } from "../middlewares/rate-limiter";

interface authRequest extends Request {
    user?: User
}

const sanitizeDocumentResponse = (doc: any) => {
    if (!doc) return null;
    const docObj = doc.toObject ? doc.toObject() : doc;
    let secureUrl = docObj.ClouinaryUrl;
    if (secureUrl && secureUrl.startsWith('http://')) {
        secureUrl = secureUrl.replace('http://', 'https://');
    }

    return {
        _id: docObj._id,
        filename: docObj.filename,
        fileType: docObj.fileType,
        ClouinaryUrl: secureUrl,
        createdAt: docObj.createdAt,
        isSaved: docObj.isSaved,
        expiresAt: docObj.expiresAt
    };
};

const generateFileHash = (filePath: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);

        stream.on('data', (chunk) => {
            hash.update(chunk);
        });

        stream.on('end', () => {
            resolve(hash.digest('hex'));
        });

        stream.on('error', (err) => {
            reject(err);
        });
    });
};

const uploadDocument = async (req: authRequest, res: Response) => {
    let filePath: string | undefined;
    try {
        const user = req?.user?.id
        const file = req.file
        if (!file) {
            throw new ApiError(400, "No Document is uploaded")
        }
        filePath = file.path
        const filename = file.filename
        if (!filePath) {
            throw new ApiError(400, "Document path is required ")
        }
        const fileType = file.originalname.split('.').pop()?.toLowerCase() || '';
        const allowedFileType = ["pdf", "docx", "jpg", "jpeg", "png"]
        if (!allowedFileType.includes(fileType)) {
            throw new ApiError(400, "File Type is invalid ")
        }
        const fileHash = await generateFileHash(filePath);
        const checkExisting = await DocumentModel.findOne({ fileHash })
        const expiresAtFromnow = new Date();
        expiresAtFromnow.setDate(expiresAtFromnow.getDate() + 7);
        const expiresForGuest = new Date();
        expiresForGuest.setMinutes(expiresForGuest.getMinutes() + 15)

        if (checkExisting) {
            const exists = await ifFileExists(checkExisting.public_id_fromCloudinary, checkExisting.fileType);
            if (exists) {
                console.log(`[Cache Hit] File exists on Cloudinary. Reusing: ${checkExisting.public_id_fromCloudinary}`);
                const newdocument = new DocumentModel({
                    UploadedBy: user ? user : null,
                    fileType,
                    filename,
                    isSaved: false,
                    expiresAt: user ? expiresAtFromnow : expiresForGuest,
                    fileHash,
                    ClouinaryUrl: checkExisting.ClouinaryUrl,
                    public_id_fromCloudinary: checkExisting.public_id_fromCloudinary,
                    isGuest: user ? false : true
                })
                const savedDocument = await newdocument.save();
                const retreivedUserSetting = await SettingModel.findOne({ userId: user })
                if (retreivedUserSetting?.autoSave === true) {
                    await saveUserDocument(user, savedDocument.id);
                }
                res.status(200)
                    .json(new ApiResponse(201, sanitizeDocumentResponse(savedDocument), "Document Created (from existing)"))
                return;
            } else {
                console.log(`[Cache Bypass] File with public_id "${checkExisting.public_id_fromCloudinary}" was not found on Cloudinary. Forcing upload.`);
            }
        }

        const document = await uploadOnCloudinary(filePath, fileType)
        const { public_id } = document;
        const cloudUrl = document.secure_url || document.url; 

        if (!document) {
            throw new ApiError(400, "Something went wrong while uploading document on cloudinary ")
        }
        const newdocument = new DocumentModel({
            UploadedBy: user ? user : null,
            fileType,
            filename,
            ClouinaryUrl: cloudUrl, 
            public_id_fromCloudinary: public_id,
            isSaved: false,
            expiresAt: user ? expiresAtFromnow : expiresForGuest,
            fileHash,
            isGuest: user ? false : true
        })
        const savedDocument = await newdocument.save();
        if (!savedDocument) {
            throw new ApiError(400, "Something went wrong while saving document!")
        }
        const retreivedUserSetting = await SettingModel.findOne({ userId: user })
        if (retreivedUserSetting?.autoSave === true) {
            await saveUserDocument(user, savedDocument.id);
        }
        res.status(200)
            .json(new ApiResponse(201, sanitizeDocumentResponse(savedDocument), "Document Created"))

    } catch (error: any) {
        console.error("Error details: ", error);
        if (error.msBeforeNext) {
            res.status(429).json({
                success: false,
                message: "Upload limit reached. Please wait 1 hour or register.",
            });
            return
        }
        if (error instanceof ApiError) {
            res.status(error.statusCode).json({ success: false, message: error.message });
        } else {
            res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
        }
    } finally {
        if (filePath && fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
                console.log(`🧹 Successfully cleaned up temp file: ${filePath}`);
            } catch (err) {
                console.error(`⚠️ Failed to delete temp file ${filePath}:`, err);
            }
        }
    }
}

const getAllUploadedDocument = async (req: authRequest, res: Response): Promise<void> => {
    try {
        const user = req.user
        if (!user) {
            throw new ApiError(400, "Something went wrong while retrieving user!")
        }
        const userId = user.id
        const userUploadedDocuments = await DocumentModel.find({ UploadedBy: userId })
        if (!userUploadedDocuments) {
            throw new ApiError(400, "Document not found")
        }
        const formattedDocuments = userUploadedDocuments.map(doc => sanitizeDocumentResponse(doc));
        
        res.status(200).json(new ApiResponse(200, formattedDocuments, "Documents retrieved successfully"));
    } catch (error) {
        if (error instanceof ApiError) {
            console.error("Caught ApiError: ", error);
            res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
            return
        }
        console.error("Unexpected error: ", error);
        res.status(500).json({
            success: false,
            message: "Internal Server Error",
        });

    }
}

const getDocumentById = async (req: authRequest, res: Response) => {
    try {
        const DocumentId = req.params.id
        const Document = await DocumentModel.findOne({ _id: DocumentId }) 
        if (!Document) {
            throw new ApiError(400, "Movie Doesnot Exist in User DB")
        }
        res.status(200)
            .json(new ApiResponse(200, sanitizeDocumentResponse(Document), "Document Fetched"))
    } catch (error) {
        if (error instanceof ApiError) {
            res.status(error.statusCode).json({ success: false, message: error.message });
            return;
        }
        res.status(500).json({ success: false, message: "Internal Server Error" })
    }
}

const deleteDocument = async (req: authRequest, res: Response) => {
    try {
        const user = req.user
        if (!user) {
            throw new ApiError(400, "Something went wrong while retrieving user!")
        }
        const userId = user.id
        const DocumentId = req.params.id
        
        const Document = await DocumentModel.findById({ _id: DocumentId })
        if (!Document) {
            throw new ApiError(400, "No Document Found");
        }
        const public_id = Document.public_id_fromCloudinary
        const fileType = Document.fileType
        const fileExistsOncloudinary = await ifFileExists(public_id, fileType)
        
        if (!fileExistsOncloudinary) {
            console.log(`File with public_id ${public_id} does not exist on Cloudinary.`);
        } else {
             await deleteFromCloudinary(public_id, fileType);
        }

        const deletedDocument = await DocumentModel.findOneAndDelete({
            _id: DocumentId,
            UploadedBy: userId,
        });
        if (!deletedDocument) {
            throw new ApiError(400, "Document not found or user is not authorized for this task!")
        }
        res.status(200)
            .json(new ApiResponse(200, { deletedId: DocumentId }, "Document Deleted Successfully"))
    } catch (error) {
        if (error instanceof ApiError) {
            res.status(error.statusCode).json({ success: false, message: error.message });
            return;
        }
        res.status(500).json({ success: false, message: "Internal Server Error" })
    }
}

const documentController = {
    uploadDocument,
    getAllUploadedDocument,
    getDocumentById,
    deleteDocument
}
export default documentController;
import { v2 as cloudinary } from 'cloudinary'
import fs from 'fs'
import { ApiError } from "./ApiError";
import { promisify } from 'util';

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.API_KEY,
    api_secret: process.env.API_SECRET
})


const uploadOnCloudinary = async (localFilePath: string, fileType: string) => {
    console.log(`[Cloudinary] Starting upload. Local path: "${localFilePath}", File type: "${fileType}"`);
    console.log(`[Cloudinary] Credentials check: CLOUD_NAME=${process.env.CLOUD_NAME ? 'defined' : 'undefined'}, API_KEY=${process.env.API_KEY ? 'defined' : 'undefined'}, API_SECRET=${process.env.API_SECRET ? 'defined' : 'undefined'}`);
    
    try {
        if (!fs.existsSync(localFilePath)) {
            console.error(`[Cloudinary] File does not exist at local path: "${localFilePath}"`);
            throw new Error(`File does not exist at local path: ${localFilePath}`);
        }
        
        const stats = fs.statSync(localFilePath);
        console.log(`[Cloudinary] File size: ${stats.size} bytes`);
        
        const imageTypes = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg']
        let resourceType: 'image' | 'raw' = 'raw';
        if (imageTypes.includes(fileType)) {
            resourceType = 'image';
        } else {
            resourceType = 'raw';
        }

        console.log(`[Cloudinary] Uploading to folder "law documents" with resource_type: "${resourceType}"`);
        
        const response = await cloudinary.uploader.upload(localFilePath, {
            folder: 'law documents',
            resource_type: resourceType,
        });
        
        console.log(`[Cloudinary] Upload successful! Public ID: "${response.public_id}", URL: "${response.secure_url || response.url}"`);
        return response;
    } catch (error: any) {
        console.error('[Cloudinary] Detailed upload error:', error);
        
        if (fs.existsSync(localFilePath)) {
            try {
                fs.unlinkSync(localFilePath);
                console.log(`[Cloudinary] Cleaned up local file: "${localFilePath}"`);
            } catch (unlinkError) {
                console.error(`[Cloudinary] Failed to clean up local file "${localFilePath}":`, unlinkError);
            }
        }
        throw new ApiError(400, `Upload failed: ${error.message || "could not process the file."}`);
    }
};

const ifFileExists = async (publicId: string, fileType: string) => {
    const resourceType = (fileType === 'pdf' || fileType === 'doc' || fileType === 'docx') ? 'raw' : 'image';
    try {
        const result = await cloudinary.api.resource(publicId, { resource_type: resourceType });
        return result;
    } catch (error) {
        console.error("Error checking file existence on Cloudinary:", error);
        return null;
    }
}

const deleteFromCloudinary = async (publicId: string, fileType: string) => {
    const resourceType = (fileType === 'pdf' || fileType === 'doc' || fileType === 'docx') ? 'raw' : 'image';
    try {
        const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        return result
    } catch (error) {
        console.error("Error deleting from Cloudinary: ", error);
    }
};
export { uploadOnCloudinary, ifFileExists, deleteFromCloudinary }
import SettingModel from "../models/settings.model";
import { NextFunction, Response, Request } from "express";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { User } from "../models/user.model";
import { settingsLimiter } from "../middlewares/rate-limiter";

interface authRequest extends Request {
    user?: User
}

const sanitizeSettings = (settings: any) => {
    if (!settings) return null;
    const obj = settings.toObject ? settings.toObject() : settings;
    const { __v, userId, ...safeSettings } = obj; 
    return safeSettings;
};

const getSettings = async (req: authRequest, res: Response, next: NextFunction) => {
    try {
        const user = req.user
        if (!user) {
            throw new ApiError(400, "User is not authenticated");
        }
        const retrievedUserSetting = await SettingModel.findOne({ userId: user._id })
        
        res.status(200)
            .json(new ApiResponse(200, sanitizeSettings(retrievedUserSetting), "Settings retrieved"))
    } catch (error) {
        next(error)
    }
}

const updateSettings = async (req: authRequest, res: Response, next: NextFunction) => {
    try {
        const user = req.user
        if (!user) {
            throw new ApiError(400, "User is not authenticated")
        }

        try {
             await settingsLimiter.consume(user.id.toString());
        } catch (limiterErr: any) {
             throw limiterErr;
        }

        const allowedUpdates = ['theme', 'language', 'clauseHighLighting', 'autoSave'];
        const updates = req.body;
        const updateObject: any = {};

        Object.keys(updates).forEach((key) => {
            if (allowedUpdates.includes(key)) {
                updateObject[key] = updates[key];
            }
        });

        if (Object.keys(updateObject).length === 0) {
            throw new ApiError(400, "No valid settings provided to update");
        }

        const UpdatedSetting = await SettingModel.findOneAndUpdate(
            { userId: user._id },
            { $set: updateObject },
            { new: true }
        );

        if (!UpdatedSetting) {
            throw new ApiError(404, "Settings not found for this user");
        }

        res.status(200)
            .json(new ApiResponse(200, sanitizeSettings(UpdatedSetting), "Setting Updated Successfully"))

    } catch (error: any) {
        if (error.msBeforeNext) {
            const seconds = Math.round(error.msBeforeNext / 1000) || 1;
            res.status(429).json({
                success: false,
                message: `Settings can only be updated once every 7 days. Please wait.`,
            });
            return
        }
        next(error)
    }
}

const resetSettings = async (req: authRequest, res: Response, next: NextFunction) => {
    try {
        const user = req.user
        if (!user) {
            throw new ApiError(400, "User is not authenticated")
        }
        const retrievedUserUpdatedSetting = await SettingModel.findOneAndUpdate(
            { userId: user._id },
            {
                theme: 'light',
                language: 'en',
                clauseHighLighting: true,
                autoSave: false
            },
            { new: true }
        )
        
        res.status(200)
            .json(new ApiResponse(200, sanitizeSettings(retrievedUserUpdatedSetting), "Reset to default setting"))
    } catch (error) {
        next(error)
    }
}

const settingController = {
    getSettings,
    updateSettings,
    resetSettings
}
export default settingController;
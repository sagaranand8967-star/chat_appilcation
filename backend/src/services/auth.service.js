import bcrypt from "bcryptjs";
import { userRepository } from "../repositories/user.repository.js";
import { generateToken } from "../lib/utils.js";
import { ApiError } from "../utils/ApiError.js";
import cloudinary from "../lib/cloudinary.js";

export const authService = {
  async signup({ fullName, email, password }, res) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw ApiError.badRequest("User already exists with this email");
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await userRepository.create({
      fullName,
      email,
      password: hashedPassword,
    });

    generateToken(newUser._id, res);

    return {
      _id: newUser._id,
      fullName: newUser.fullName,
      email: newUser.email,
      profilePicture: newUser.profilePicture,
    };
  },

  async login({ email, password }, res) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw ApiError.badRequest("Invalid email or password");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw ApiError.badRequest("Invalid email or password");
    }

    generateToken(user._id, res);

    return {
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePicture: user.profilePicture,
    };
  },

  async updateProfile(userId, { profilepic }) {
    if (!profilepic || typeof profilepic !== "string") {
      throw ApiError.badRequest("Profile picture data is required");
    }

    // Validate base64 data URL format
    if (!profilepic.startsWith("data:image/")) {
      throw ApiError.badRequest("Invalid image format. Please upload a valid image file.");
    }

    let uploadResponse;
    try {
      uploadResponse = await cloudinary.uploader.upload(profilepic, {
        folder: "chat_app_profiles",
        transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
      });
    } catch (error) {
      const msg = error?.message || "Image upload failed";
      if (msg.includes("api_key") || msg.includes("api_secret")) {
        throw ApiError.internal("Image service configuration error. Please contact support.");
      }
      if (msg.includes("Invalid image") || msg.includes("File size too large")) {
        throw ApiError.badRequest("Invalid or corrupted image file. Please try a different image.");
      }
      throw ApiError.internal("Failed to upload image. Please try again later.");
    }

    const updatedUser = await userRepository.updateProfile(userId, {
      profilePicture: uploadResponse.secure_url,
    });
    return updatedUser;
  },

  async checkAuth(user) {
    if (!user) {
      throw ApiError.unauthorized();
    }
    return {
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePicture: user.profilePicture,
      createdAt: user.createdAt,
    };
  },
};

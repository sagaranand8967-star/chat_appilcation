import jwt from 'jsonwebtoken';

export const generateToken = (userId, res) => {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
  
  res.cookie("jwt", token, {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV !== "development",
    // "none" + secure:true allows cross-origin cookie (required for Render/separate domain deployments)
    sameSite: process.env.NODE_ENV === "development" ? "lax" : "none",
  });

  return token;
};

import ratelimiter from "../config/upstash.js";

const rateLimiter = async (req, res, next) => {
  try {
    const { success } = await ratelimiter.limit("my-rate-limit");
    if (!success) {
      return res.status(429).json({ message: "Too many request" });
    }
    next();
  } catch (error) {
    console.log("Rate limit error", error);
    next(error);
  }
};

export default rateLimiter;

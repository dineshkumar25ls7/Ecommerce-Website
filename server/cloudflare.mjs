import { api } from "./api.mjs";

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/v1/")) {
      // This deployment authenticates store accounts directly.
      return api(request, {
        DB: env.DB,
        ADMIN_EMAIL: env.ADMIN_EMAIL,
        ADMIN_PASSWORD: env.ADMIN_PASSWORD,
        RAZORPAY_KEY_ID: env.RAZORPAY_KEY_ID,
        RAZORPAY_KEY_SECRET: env.RAZORPAY_KEY_SECRET,
        RAZORPAY_WEBHOOK_SECRET: env.RAZORPAY_WEBHOOK_SECRET,
      });
    }
    if (path.startsWith("/api/")) {
      return Response.json({ success: false, message: "Unknown API route" }, { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};

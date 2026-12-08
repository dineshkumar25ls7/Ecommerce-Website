// wraps async route handlers so a thrown error becomes a JSON 500 instead of a hung request
exports.asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

exports.HttpError = class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
};

import { createRemoteJWKSet, errors, jwtVerify } from "jose";

const ALLOWED_ROLES = new Set(["user", "operator", "admin"]);

const jwksUrl = new URL("/api/auth/jwks", process.env.CLIENT_URL);
const issuer = process.env.JWT_ISSUER;
const audience = process.env.JWT_AUDIENCE;

if (!issuer || !audience) {
  throw new Error("JWT issuer and audience must be configured");
}

// Created once at startup so requests reuse the cached remote JWKS resolver.
const jwks = createRemoteJWKSet(jwksUrl);

function unauthorized(res, message = "Authentication required") {
  return res.status(401).json({ success: false, message });
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isVerificationError(error) {
  // Covers expired/invalid tokens, signature failures and JWKS lookup failures.
  return error instanceof errors.JOSEError;
}

export async function authMiddleware(req, res, next) {
  const authorization = req.get("authorization");

  if (!authorization) {
    return unauthorized(res);
  }

  const [scheme, token, ...extra] = authorization.trim().split(/\s+/);

  if (scheme?.toLowerCase() !== "bearer" || !token || extra.length > 0) {
    return unauthorized(res, "Invalid authorization header");
  }

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience,
    });

    const id = isNonEmptyString(payload.id) ? payload.id : payload.sub;
    const email = payload.email;
    const role = payload.role;

    if (
      !isNonEmptyString(id) ||
      !isNonEmptyString(email) ||
      !isNonEmptyString(role) ||
      !ALLOWED_ROLES.has(role)
    ) {
      return unauthorized(res, "Invalid authentication token");
    }

    req.user = {
      id,
      email,
      role,
      isVerified: payload.isVerified === true,
    };

    return next();
  } catch (error) {
    if (isVerificationError(error)) {
      return unauthorized(res, "Invalid or expired authentication token");
    }

    // JWKS/network failures are authentication failures; do not leak details.
    if (error instanceof TypeError && /fetch|network|socket|timeout/i.test(error.message)) {
      return unauthorized(res, "Authentication service temporarily unavailable");
    }

    return next(error);
  }
}

export default authMiddleware;

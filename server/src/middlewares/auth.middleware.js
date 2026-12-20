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

function isAuthServiceUnavailable(error) {
  if (error instanceof errors.JWKSTimeout || error instanceof errors.JWKSInvalid) {
    return true;
  }

  // Remote JWKS fetch failures surface as TypeError with a nested network error cause.
  if (error instanceof TypeError && error.cause instanceof Error) {
    return true;
  }

  return false;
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
    if (isAuthServiceUnavailable(error)) {
      return res.status(503).json({
        success: false,
        message: "Authentication service temporarily unavailable",
      });
    }

    // Invalid/expired/incorrectly signed tokens and verification/claim failures.
    if (error instanceof errors.JOSEError) {
      return unauthorized(res, "Invalid or expired authentication token");
    }

    return next(error);
  }
}

export default authMiddleware;

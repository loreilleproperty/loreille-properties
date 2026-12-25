// HELPER: Decode Base64URL
// =====================================================

function decodeBase64URL(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");

  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");

  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

// =====================================================
// HELPER: Parse JWT
// =====================================================

function parseJWTPart(value) {
  const bytes = decodeBase64URL(value);

  const text = new TextDecoder().decode(bytes);

  return JSON.parse(text);
}

// =====================================================
// VERIFY CLOUDFLARE ACCESS
// =====================================================

async function verifyAccess(
  request,
  { ACCESS_AUD, ADMIN_EMAIL, TEAM_DOMAIN },
) {
  if (
    !ACCESS_AUD ||
    !ADMIN_EMAIL ||
    !TEAM_DOMAIN ||
    !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(TEAM_DOMAIN)
  )
    throw Error("Access not configured");

  const cookie = request.headers.get("Cookie") || "";

  const match = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);

  // Prefer the assertion verified by Access over a stale browser cookie.
  const token = request.headers.get("Cf-Access-Jwt-Assertion") || match?.[1];

  if (!token) {
    throw new Error("Cloudflare Access login required");
  }

  const parts = token.split(".");

  if (parts.length !== 3) {
    throw new Error("Invalid authentication token");
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;

  const jwtHeader = parseJWTPart(encodedHeader);
  const payload = parseJWTPart(encodedPayload);

  if (jwtHeader.alg !== "RS256" || !jwtHeader.kid) {
    throw new Error("Unsupported authentication token");
  }

  const issuer = `https://${TEAM_DOMAIN}`;

  const now = Math.floor(Date.now() / 1000);

  if (
    payload.iss !== issuer ||
    !Array.isArray(payload.aud) ||
    !payload.aud.includes(ACCESS_AUD) ||
    typeof payload.exp !== "number" ||
    payload.exp <= now ||
    (typeof payload.nbf === "number" && payload.nbf > now)
  ) {
    throw new Error("Authentication token is not valid");
  }

  // Retrieve Cloudflare public signing keys

  const response = await fetch(`${issuer}/cdn-cgi/access/certs`);

  if (!response.ok) {
    throw new Error("Could not verify Cloudflare Access");
  }

  const certificates = await response.json();

  const jwk = certificates.keys.find(
    (key) =>
      key.kid === jwtHeader.kid && key.kty === "RSA" && key.alg === "RS256",
  );

  if (!jwk) {
    throw new Error("Authentication signing key not found");
  }

  // Import Cloudflare public key

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256",
    },
    false,
    ["verify"],
  );

  // Prepare signed JWT data

  const signedData = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`,
  );

  const signature = decodeBase64URL(encodedSignature);

  // Verify JWT signature

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    signature,
    signedData,
  );

  if (!valid) {
    throw new Error("Authentication signature invalid");
  }

  // Only allow the authorised admin email

  if (
    typeof payload.email !== "string" ||
    payload.email.toLowerCase() !== ADMIN_EMAIL
  ) {
    throw new Error("Admin access denied");
  }

  return true;
}
export default {async fetch(request,env){
 if(new URL(request.url).hostname!=="loreille-landlords-staging.pages.dev")return new Response("Private preview",{status:403})
 try{await verifyAccess(request,env)}catch{return new Response("Sign in with Cloudflare Access",{status:403})}
 return env.ASSETS.fetch(request)
}}

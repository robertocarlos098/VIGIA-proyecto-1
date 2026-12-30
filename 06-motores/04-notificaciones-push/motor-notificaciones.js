// VIGIA 400.10UI - Motor de notificaciones real (Web Push sin dependencias).
// Avisa al telefono con la app cerrada cuando administracion crea una
// notificacion. Las suscripciones viven en Supabase, coleccion "push".
// Sin VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en el servidor no envia nada
// y estado() lo dice claro, no finge que envio.
const crypto = require("crypto");
function crearMotorNotificaciones({ sb, env = process.env } = {}) {
  const VAPID_PUB = env.VAPID_PUBLIC_KEY || "";
  const VAPID_PRIV = env.VAPID_PRIVATE_KEY || "";
  const VAPID_SUB = env.VAPID_SUBJECT || "mailto:admin@vigia.app";
  const b64u = b => Buffer.from(b).toString("base64url");
  function vapidJWT(audiencia) {
    const cab = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
    const cue = b64u(JSON.stringify({ aud: audiencia, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: VAPID_SUB }));
    const pub = Buffer.from(VAPID_PUB, "base64url");
    const llave = crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256",
      x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)), d: VAPID_PRIV }, format: "jwk" });
    const firma = crypto.sign("sha256", Buffer.from(cab + "." + cue), { key: llave, dsaEncoding: "ieee-p1363" });
    return cab + "." + cue + "." + b64u(firma);
  }
  function cifrarPush(sub, datos) {
    const uaPub = Buffer.from(sub.keys.p256dh, "base64url");
    const auth = Buffer.from(sub.keys.auth, "base64url");
    const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
    const asPub = ecdh.getPublicKey(); const secreto = ecdh.computeSecret(uaPub);
    const hkdf = (sal, ikm, info, len) => crypto.hkdfSync("sha256", ikm, sal, info, len);
    const ikm = Buffer.from(hkdf(auth, secreto, Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub]), 32));
    const sal = crypto.randomBytes(16);
    const cek = Buffer.from(hkdf(sal, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
    const nonce = Buffer.from(hkdf(sal, ikm, Buffer.from("Content-Encoding: nonce\0"), 12));
    const claro = Buffer.concat([Buffer.from(JSON.stringify(datos)), Buffer.from([2])]);
    const cif = crypto.createCipheriv("aes-128-gcm", cek, nonce);
    const cuerpo = Buffer.concat([cif.update(claro), cif.final(), cif.getAuthTag()]);
    const cab = Buffer.alloc(21); sal.copy(cab, 0); cab.writeUInt32BE(4096, 16); cab[20] = asPub.length;
    return Buffer.concat([cab, asPub, cuerpo]);
  }
  async function enviarPushAdmin(aviso) {
    if (!VAPID_PUB || !VAPID_PRIV) return { ok: false, configurado: false, enviados: 0, fallidos: 0 };
    let enviados = 0, fallidos = 0;
    try {
      const filas = await sb("vigia_records", "GET", "?collection=eq.push&select=id,data");
      for (const f of filas) {
        const d = f.data || {}; const sub = d.subscription;
        if (!sub || !sub.endpoint || !sub.keys) continue;
        const destino = aviso.destino || "todos";
        if (destino !== "todos" && destino !== f.id && destino !== d.correo && destino !== d.usuarioId) continue;
        try {
          const r = await fetch(sub.endpoint, { method: "POST", headers: {
            "content-type": "application/octet-stream", "content-encoding": "aes128gcm",
            ttl: "86400", urgency: "high",
            authorization: "vapid t=" + vapidJWT(new URL(sub.endpoint).origin) + ", k=" + VAPID_PUB },
            body: cifrarPush(sub, { titulo: aviso.titulo || "VIGIA", mensaje: aviso.mensaje || "", url: "./" }) });
          if (r.status === 404 || r.status === 410) {
            await sb("vigia_records", "DELETE", `?collection=eq.push&id=eq.${encodeURIComponent(f.id)}`);
            fallidos++;
          } else if (r.ok || r.status === 201) enviados++;
          else fallidos++;
        } catch (e) { fallidos++; console.error("push", e.message); }
      }
    } catch (e) { console.error("push admin", e.message); return { ok: false, configurado: true, enviados, fallidos, error: e.message }; }
    return { ok: true, configurado: true, enviados, fallidos };
  }
  function idEquipo(usuarioId, endpoint) {
    return usuarioId + "-" + crypto.createHash("sha256").update(String(endpoint || "")).digest("hex").slice(0, 16);
  }
  return {
    publicKey: VAPID_PUB,
    configurado: !!(VAPID_PUB && VAPID_PRIV),
    estado: () => ({ configurado: !!(VAPID_PUB && VAPID_PRIV) }),
    enviarPushAdmin,
    idEquipo
  };
}
module.exports = { crearMotorNotificaciones };

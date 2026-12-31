// Finds the one CA certificate that anchors the database server's TLS
// certificate, and writes it to a file of its own.
//
// Why: the migration engine behind `prisma migrate deploy` reads only the
// FIRST certificate of the file named in `sslcert`. The RDS bundle holds 114
// CAs (every region and key type), and the first one is not ours, so the
// engine rejected the server and the app never started. The app's own pool
// (node-postgres) handles the whole bundle, so only migrations need this.
//
// How: connect once like a PostgreSQL client (SSLRequest, then TLS), verify
// the server against the FULL bundle, hostname included, then take the root
// of the verified chain. Nothing is pinned in config, so a CA rotation on RDS
// (e.g. to rds-ca-rsa4096-g1) keeps working without a new image.
import net from "node:net";
import tls from "node:tls";
import { once } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SSL_REQUEST = Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f]); // length 8, code 80877103

const toPem = (der) =>
  `-----BEGIN CERTIFICATE-----\n${der.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END CERTIFICATE-----\n`;

export async function serverCaFile({ host, port, caFile, timeoutMs = 5000 }) {
  const socket = net.connect({ host, port });
  socket.setTimeout(timeoutMs, () => socket.destroy(new Error(`timed out reaching ${host}:${port}`)));
  try {
    await once(socket, "connect");
    socket.write(SSL_REQUEST);
    const [answer] = await once(socket, "data");
    if (answer.toString("latin1", 0, 1) !== "S") throw new Error("database server refused TLS");

    const secure = tls.connect({ socket, servername: host, ca: readFileSync(caFile), rejectUnauthorized: true });
    await once(secure, "secureConnect"); // rejects if the certificate or hostname doesn't verify
    let cert = secure.getPeerCertificate(true);
    while (cert.issuerCertificate && cert.issuerCertificate.fingerprint256 !== cert.fingerprint256) {
      cert = cert.issuerCertificate; // walk up to the trust anchor (self-signed root)
    }
    secure.destroy();

    const file = join(mkdtempSync(join(tmpdir(), "streamly-db-ca-")), "server-ca.pem");
    writeFileSync(file, toPem(cert.raw));
    return { file, subject: cert.subject.CN };
  } finally {
    socket.destroy();
  }
}

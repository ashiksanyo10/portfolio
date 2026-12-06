---
name: q-day
description: Check whether a website is ready for post-quantum TLS and fix it on servers the user controls. Use when the user asks to make a site post-quantum, quantum-safe or PQ-ready, to enable ML-KEM / X25519MLKEM768 / hybrid key exchange, to check "harvest now, decrypt later" exposure, or to audit a TLS certificate chain for weak or soon-distrusted CA keys.
---

# Q-Day: get a website's TLS ready before quantum computers arrive

You are helping someone make their website's TLS ready for quantum computers.
There are two things to check and, where the user controls the server, fix:

1. **Key exchange.** Does the site negotiate the hybrid group `X25519MLKEM768`
   (classical X25519 + ML-KEM-768, standardised in FIPS 203)? Without it,
   traffic recorded today could be decrypted later by a large quantum
   computer ("harvest now, decrypt later"). This is the fix that matters most.
2. **Certificate chain.** What key types do the intermediate and root CA
   certificates use? Report them, and flag P-256 CA keys if the browser root
   programs' *current* policy calls them out (check, do not assume).

Be honest about the limits: hybrid ML-KEM protects the session keys. The
certificate signatures are still classical (RSA / ECDSA). A P-384 or RSA chain
is a stronger *classical* chain, not a post-quantum one. Post-quantum
certificates (ML-DSA, Merkle Tree Certificates) are not something a site
owner can deploy for browsers yet, so do not promise them.

## Safety rules (always)

- Never print, copy or upload private keys. Refer to key files by path only.
- Back up every config file before editing it (`cp file file.bak.$(date +%s)`).
- Validate config before any reload (`nginx -t`, `apachectl configtest`,
  `haproxy -c -f ...`, `caddy validate`).
- Ask the user before reloading or restarting anything in production.
- Never delete or overwrite an existing certificate. Issue new ones alongside.
- Only touch servers and accounts the user says they control.

## Step 0: inputs

Ask only for what you don't have:
- The domain (and port, if not 443).
- Whether you have shell access to the server, or only a hosting dashboard.

## Step 1: check current policy

Browser root-program rules change. Before saying anything about P-256 CA keys
being distrusted, look up the current Chrome Root Program policy (and Mozilla's
if relevant). If you can't verify a date or rule, say so instead of guessing.

## Step 2: find who terminates TLS

```bash
curl -sI https://DOMAIN | grep -iE '^(server|via|cf-ray|x-amz-cf-id|x-vercel-id|x-nf-request-id|x-served-by):'
```

- `cf-ray` means Cloudflare, `x-amz-cf-id` CloudFront, `x-vercel-id` Vercel,
  `x-nf-request-id` Netlify, `x-served-by` often Fastly.
- If a CDN or managed host terminates TLS, the user's own server config does
  not decide what browsers negotiate. Fixes happen in that provider's settings.
- With shell access, also check versions: `nginx -V 2>&1 | grep -i openssl`,
  `apachectl -V`, `haproxy -vv | grep -i ssl`, `node -p process.versions.openssl`,
  `openssl version`.

## Step 3: test key exchange

Needs OpenSSL 3.5 or newer on the machine you test from (`openssl version`).

```bash
echo | openssl s_client -connect DOMAIN:443 -servername DOMAIN \
  -groups X25519MLKEM768 2>&1 | grep -iE 'negotiated.*group|server temp key|alert|handshake failure'
```

- `X25519MLKEM768` in the negotiated group line: **pass**.
- A handshake failure with only that group offered: the server doesn't
  support it. Confirm with a normal handshake (drop `-groups`) so you don't
  blame a network problem on missing ML-KEM.
- No OpenSSL 3.5 available? Tell the user to open the site in a current Chrome,
  DevTools > Security, and read the "key exchange" line.

## Step 4: inspect the certificate chain

```bash
echo | openssl s_client -connect DOMAIN:443 -servername DOMAIN -showcerts 2>/dev/null \
  | awk '/BEGIN CERT/{n++} n{print > ("chain-" n ".pem")} /END CERT/{close("chain-" n ".pem")}'
for f in chain-*.pem; do
  echo "== $f"
  openssl x509 -in "$f" -noout -subject -issuer -enddate
  openssl x509 -in "$f" -noout -text | grep -E 'Public Key Algorithm|Public-Key:|NIST CURVE|ASN1 OID'
done
```

`chain-1.pem` is the site's own (leaf) certificate; the rest are CA
certificates. `prime256v1` / `P-256` on a CA certificate is what to flag.
Remember the served chain may not include the root; name the root from the
last issuer line.

## Step 5: fix

### Managed hosting / CDN (no shell)
Give dashboard guidance only, and only for settings you can confirm exist for
that provider (many large CDNs already enable hybrid ML-KEM by default). Don't
invent menu paths.

### nginx
Requires nginx built against OpenSSL 3.5+ (or BoringSSL / AWS-LC).
```nginx
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1:secp384r1;
```
Then `nginx -t`, and reload only after the user agrees.

### Apache (mod_ssl)
Requires mod_ssl linked against OpenSSL 3.5+.
```apache
SSLOpenSSLConfCmd Groups X25519MLKEM768:X25519:prime256v1:secp384r1
```
Then `apachectl configtest`, and reload only after the user agrees.

### Caddy
Builds made with Go 1.24 or newer offer X25519MLKEM768 by default. Check with
`caddy version` / `caddy build-info`; upgrading Caddy is usually the whole fix.

### HAProxy
Requires HAProxy linked against OpenSSL 3.5+ (or AWS-LC).
```haproxy
global
    ssl-default-bind-curves X25519MLKEM768:X25519:P-256:P-384
```
Then `haproxy -c -f /etc/haproxy/haproxy.cfg`, and reload only after the user agrees.

### Node.js (`tls` / `https`)
Requires a Node build whose `process.versions.openssl` is 3.5+.
```js
https.createServer({ key, cert, ecdhCurve: 'X25519MLKEM768:X25519:P-256:P-384' }, app);
```

### The certificate chain
The CA's keys are chosen by the CA, not by the site. To move off a P-256 CA:
- Pick a CA and chain whose intermediate and root keys are P-384 or RSA.
- With Let's Encrypt, an ECDSA P-384 leaf is issued from their P-384
  intermediates. Issue alongside the existing certificate:
  ```bash
  certbot certonly --key-type ecdsa --elliptic-curve secp384r1 -d DOMAIN --cert-name DOMAIN-p384
  ```
  then point the server at the new files, validate, and reload with permission.
- Check the CA's current documentation for chain details before promising one.

## Step 6: verify and report

Re-run Steps 3 and 4 and give the user a short before/after table:

| Check | Before | After |
|---|---|---|
| Hybrid ML-KEM (X25519MLKEM768) | | |
| CA key types in chain | | |
| Leaf certificate expiry | | |
| What still needs the user (dashboard, reload, renewal) | | |

End with one sentence on what is now protected (session keys against
harvest-now-decrypt-later) and what isn't yet (certificate signatures).

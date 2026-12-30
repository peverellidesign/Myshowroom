# Copia di prova del sito, da mostrare al cliente (non è il sito definitivo)
FROM caddy:2-alpine AS caddy
FROM node:22-alpine
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY cantiere.mjs /app/cantiere.mjs
COPY sito /srv
# le storie girano a parte: se si fermano, il sito resta comunque online
CMD ["sh", "-c", "(while true; do node /app/cantiere.mjs; sleep 5; done) & exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]

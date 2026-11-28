# The public website and dashboard (apps/web). Build from the repository root: see deploy/README.md.
FROM node:22-bookworm-slim
WORKDIR /repo/apps/web

COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY apps/web ./

# Next.js writes NEXT_PUBLIC_* values into the build, so they are needed here as well as at run time. All are public.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_APK_URL
ARG NEXT_PUBLIC_APK_VERSION
ARG NEXT_PUBLIC_APK_SIZE
ARG NEXT_PUBLIC_APK_SHA256
ENV NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536
RUN npm run build

ENV NODE_ENV=production NODE_OPTIONS=
RUN chown -R node:node .next
USER node
EXPOSE 3002
CMD ["npm", "run", "start"]

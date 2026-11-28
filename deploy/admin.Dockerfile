# The admin (apps/admin). Build from the repository root: see deploy/README.md. The Evaluation page reads the results
# files in ml/ and the app's model manifest, so both are copied. The Detector's training and photo pages need the
# developer's computer (datasets, weights, Kaggle key) and are not usable here.
FROM node:22-bookworm-slim
WORKDIR /repo/apps/admin

COPY apps/admin/package.json apps/admin/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY apps/admin ./
COPY ml /repo/ml
COPY apps/mobile/assets/models/model_manifest.json /repo/apps/mobile/assets/models/model_manifest.json

# Public values, written into the build.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536
RUN npm run build

ENV NODE_ENV=production NODE_OPTIONS=
RUN chown -R node:node .next
USER node
EXPOSE 3001
CMD ["npm", "run", "start"]

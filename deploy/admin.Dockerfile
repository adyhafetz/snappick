# The admin (apps/admin). Build from the repository root: see deploy/README.md. The Evaluation page and the Detector
# read ml/ and the app's model manifest, so both are copied. What the Detector writes (photos, weights, runs, results,
# review decisions, recipes) lives in volumes, so a rebuild keeps it.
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
# A second copy of the results and review files from Git: at start, files the volume does not have yet are added to it.
RUN mkdir -p /repo/ml/data /repo/ml/pipelines /repo/seed \
  && cp -r /repo/ml/baseline/experiments /repo/ml/relabels /repo/seed/ \
  && chown -R node:node .next /repo/ml
USER node
EXPOSE 3001
CMD ["sh", "-c", "cp -rn /repo/seed/experiments/. /repo/ml/baseline/experiments/; cp -rn /repo/seed/relabels/. /repo/ml/relabels/; exec npm run start"]

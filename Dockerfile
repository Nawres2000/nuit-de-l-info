# syntax=docker/dockerfile:1
# Full-stack image: Node.js backend (Mnémo copilot API with AI provider)
# + museum front-end + side projects. Configure the AI with env variables.
FROM node:22-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY server/package.json server/package-lock.json* ./server/
RUN cd server && npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY server/src ./server/src
COPY client ./client
COPY pitch ./pitch
COPY packages/litha-coffee-loader/dist ./packages/litha-coffee-loader/dist
COPY packages/litha-coffee-loader/demo ./packages/litha-coffee-loader/demo
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/src/index.js"]

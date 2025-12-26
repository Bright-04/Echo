# Backend Dockerfile (Node.js example)
FROM node:20-bookworm
WORKDIR /app
ENV CI=true
COPY package*.json ./
# Install dependencies
RUN npm install --no-audit --unsafe-perm
COPY . .
EXPOSE 4000
CMD ["sh", "-c", "npm run prisma:migrate:postgres && npm run dev"]

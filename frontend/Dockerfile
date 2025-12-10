# Frontend Dockerfile
FROM node:20-alpine
WORKDIR /app
ENV CI=true
COPY package*.json ./
# Install dependencies
RUN npm install --no-audit --unsafe-perm
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

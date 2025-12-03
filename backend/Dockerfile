# Backend Dockerfile (Node.js example)
FROM node:20-bookworm
WORKDIR /app
ENV CI=true
COPY package*.json ./
# Use npm ci when package-lock.json exists for deterministic installs; otherwise fallback to npm install.
RUN sh -c 'if [ -f package-lock.json ]; then \
		npm ci --silent --no-audit --prefer-offline --unsafe-perm; \
	else \
		npm install --silent --no-audit --prefer-offline --unsafe-perm; \
	fi'
COPY . .
EXPOSE 4000
CMD ["npm", "run", "dev"]

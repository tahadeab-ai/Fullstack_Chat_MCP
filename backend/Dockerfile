FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev && chown -R node:node /app/node_modules

COPY --chown=node:node . .

USER node

EXPOSE 5000

CMD ["npm", "start"]

FROM node:18

WORKDIR /usr/src/carService

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 8000

# Start the service
# for prod
# CMD ["node", "index.js","dev"]
# for dev
CMD ["npm", "run", "dev"]

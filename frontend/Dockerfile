FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:30080
ARG NEXT_PUBLIC_ML_DETECTOR_URL=http://localhost:30800
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_ML_DETECTOR_URL=$NEXT_PUBLIC_ML_DETECTOR_URL

RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]

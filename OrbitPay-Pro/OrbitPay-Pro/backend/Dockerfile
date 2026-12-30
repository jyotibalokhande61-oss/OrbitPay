FROM node:22-alpine AS ui
WORKDIR /ui
COPY ui/package.json ./
RUN npm install --no-audit --no-fund
COPY ui ./
RUN npm run build
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src src
COPY --from=ui /ui/dist/ src/main/resources/static/
RUN mvn -B package
FROM eclipse-temurin:21-jre
COPY --from=build /app/target/smart-banking-1.0.0.jar /orbit.jar
ENTRYPOINT ["java","-Duser.timezone=Asia/Kolkata","-jar","/orbit.jar"]

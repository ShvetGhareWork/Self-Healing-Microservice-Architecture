FROM maven:3.9-eclipse-temurin-21 AS build

WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY eureka-server/pom.xml ./eureka-server/pom.xml
COPY identity-service/pom.xml ./identity-service/pom.xml
COPY patient-service/pom.xml ./patient-service/pom.xml
COPY doctor-service/pom.xml ./doctor-service/pom.xml
COPY department-service/pom.xml ./department-service/pom.xml
COPY appointment-service/pom.xml ./appointment-service/pom.xml
COPY insurance-service/pom.xml ./insurance-service/pom.xml
COPY admin-analytics-service/pom.xml ./admin-analytics-service/pom.xml
COPY api-gateway/pom.xml ./api-gateway/pom.xml
COPY watcher/pom.xml ./watcher/pom.xml
COPY watcher/src ./watcher/src

RUN mvn -B -pl watcher -am clean package -DskipTests

FROM eclipse-temurin:21-jre

WORKDIR /app
COPY --from=build /workspace/watcher/target/watcher-0.0.1-SNAPSHOT.jar /app/watcher.jar

EXPOSE 8088
ENTRYPOINT ["java", "-jar", "/app/watcher.jar"]
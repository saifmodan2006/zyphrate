FROM golang:1.26.11-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY *.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /speed-engine .
FROM alpine:3.23
RUN addgroup -S zyphrate && adduser -S -G zyphrate zyphrate
USER zyphrate
COPY --from=build /speed-engine /usr/local/bin/speed-engine
EXPOSE 8080
ENTRYPOINT ["speed-engine"]

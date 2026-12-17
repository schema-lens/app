# Third-party sources

The Docker images built from this repository contain software from their base images, including components under the GPL and LGPL. This repository's own code is licensed under the Apache License 2.0.

| Image | Base image |
|---|---|
| `ghcr.io/schema-lens/api` | `eclipse-temurin` JRE, Alpine |
| `ghcr.io/schema-lens/ui` | `nginx/nginx-unprivileged`, Alpine slim |

- Alpine Linux packages: the `aports` repository at https://gitlab.alpinelinux.org/alpine/aports, at the commit recorded for each package (`c:` lines in `/lib/apk/db/installed` inside the image), and the original sources at https://distfiles.alpinelinux.org/.
- Eclipse Temurin (`api`): https://github.com/adoptium/jdk25u at the tag matching `java -version`.
- nginx (`ui`): https://nginx.org/en/download.html.

If you can't obtain the source this way, open an issue in this repository with the image tag or digest and package name.

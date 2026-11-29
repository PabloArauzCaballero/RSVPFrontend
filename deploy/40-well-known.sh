#!/bin/sh
# nginx image hook (/docker-entrypoint.d): publish the verification files from the container's runtime variables.
exec sh /usr/local/bin/render-well-known.sh /usr/share/nginx/html

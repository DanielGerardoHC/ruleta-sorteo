# Ruleta / Rifa — sitio estático servido por nginx
# Usa nginx:latest porque ya existe en el servidor (no se descarga nada nuevo).
FROM nginx:latest

RUN rm -f /usr/share/nginx/html/*
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
# Usuario de la administración (solo contiene el hash de la contraseña)
COPY --chown=root:nginx --chmod=640 docker/htpasswd /etc/nginx/htpasswd
COPY index.html shared.js xlsx.js /usr/share/nginx/html/
COPY admin/index.html /usr/share/nginx/html/admin/index.html

EXPOSE 80

FROM mysql:8.0
ENV MYSQL_ROOT_PASSWORD=fake_password
ENV MYSQL_DATABASE=socksdb
ENV MYSQL_ALLOW_EMPTY_PASSWORD=true
COPY init.sql /docker-entrypoint-initdb.d/01-schema.sql
COPY load-images.sh /docker-entrypoint-initdb.d/02-load-images.sh
COPY images/ /docker-entrypoint-initdb.d/images/
RUN chmod +x /docker-entrypoint-initdb.d/02-load-images.sh
CMD ["mysqld", "--default-authentication-plugin=mysql_native_password"]

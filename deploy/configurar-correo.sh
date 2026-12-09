#!/usr/bin/env bash
# Configura Gmail para enviar los códigos de verificación y lo prueba.
# Uso (en el servidor):  cd ~/EcoPrint-ESPE/deploy && bash configurar-correo.sh
set -euo pipefail
cd "$(dirname "$0")"

read -rp "Gmail que enviará los códigos: " U
read -rsp "Contraseña de aplicación (16 letras, no se ve al escribir): " K; echo
K="${K// /}"
[[ "$U" == *@* ]] || { echo "Ese correo no es válido."; exit 1; }
[[ ${#K} -eq 16 ]] || { echo "La contraseña de aplicación debe tener 16 letras (tiene ${#K})."; exit 1; }

poner() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi; }
poner SMTP_HOST smtp.gmail.com
poner SMTP_PORT 465
poner SMTP_USER "$U"
poner SMTP_PASS "$K"
poner SMTP_FROM "\"EcoPrint ESPE <$U>\""
unset K

docker compose -f docker-compose.prod.yml up -d api
sleep 5
docker compose -f docker-compose.prod.yml exec -T api node -e "
const n = require('nodemailer');
n.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT, secure: true,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
 .verify()
 .then(() => console.log('LISTO: Gmail aceptó la contraseña. Los códigos ya se envían por correo.'),
       (e) => { console.log('ERROR: Gmail rechazó la conexión: ' + e.message); process.exit(1); });"

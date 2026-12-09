import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Cabeceras de seguridad. CSP desactivada: kiosco, mapa y Swagger usan scripts en línea;
  // frameguard desactivado: la web muestra el mapa dentro de un iframe.
  app.use(helmet({ contentSecurityPolicy: false, frameguard: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.useBodyParser('json', { limit: '1mb' }); // fotos de perfil/productos
  // CORS_ORIGINS="https://ecoprint.ejemplo.com,http://localhost:8081"; vacío = cualquiera (desarrollo)
  const origins = process.env.CORS_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({ origin: origins?.length ? origins : true });
  app.set('trust proxy', 1); // detrás de Caddy/Nginx: el rate limit usa la IP real
  app.setGlobalPrefix('api', { exclude: ['kiosk/(.*)', 'health', 'mapa'] });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );

  const config = new DocumentBuilder()
    .setTitle('EcoPrint ESPE API')
    .setDescription('Catálogo 3D, pedidos, reciclaje con QR dinámico y canjes')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`EcoPrint API escuchando en http://localhost:${port} (docs en /docs)`);
}
bootstrap();

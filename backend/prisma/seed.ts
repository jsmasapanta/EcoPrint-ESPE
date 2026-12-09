/* Datos iniciales para el prototipo. Ejecuta: npm run seed */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { encrypt, fingerprint } from '../src/common/security';

const prisma = new PrismaClient();
const img = (text: string, bg: string) =>
  `https://placehold.co/600x600/${bg}/ffffff/png?text=${encodeURIComponent(text)}`;

async function main() {
  // Usuarios de prueba (verificados). Cédulas válidas de ejemplo, no de personas reales.
  const people = [
    { email: process.env.SEED_ADMIN_EMAIL ?? 'admin@espe.edu.ec', pass: process.env.SEED_ADMIN_PASSWORD ?? 'EcoAdmin2026!',
      name: 'Administrador EcoPrint', role: 'ADMIN' as const, points: 0, cedula: '1710034065', phone: '0990000001', career: 'Software', level: 8 },
    { email: 'operador@espe.edu.ec', pass: 'Operador2026!', name: 'Operador Punto de Entrega', role: 'OPERATOR' as const,
      points: 0, cedula: '1712345675', phone: '0990000002', career: 'Mecatrónica', level: 6 },
    { email: 'estudiante@espe.edu.ec', pass: 'Estudiante2026!', name: 'Estudiante Demo ESPE', role: 'USER' as const,
      points: 120, cedula: '0102030400', phone: '0990000003', career: 'Tecnologías de la Información', level: 5 },
  ];
  // En producción solo se crea el admin, salvo SEED_DEMO=true (útil para la exposición)
  const demo = process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO === 'true';
  for (const p of demo ? people : people.slice(0, 1)) {
    const data = {
      name: p.name, role: p.role, emailVerified: true, consentAt: new Date(),
      cedulaEnc: encrypt(p.cedula), cedulaHash: fingerprint(p.cedula), phoneEnc: encrypt(p.phone),
      career: p.career, level: p.level,
    };
    await prisma.user.upsert({
      where: { email: p.email },
      update: data,
      create: { ...data, email: p.email, points: p.points, passwordHash: await bcrypt.hash(p.pass, 12) },
    });
  }

  if ((await prisma.product.count({ where: { pointsCost: { not: null } } })) === 0) {
    await prisma.product.deleteMany({ where: { orders: { none: {} } } });
    const colors = ['Verde', 'Turquesa', 'Blanco', 'Negro'];
    await prisma.product.createMany({
      data: [
        { pointsCost: 150, name: 'Dog Place', category: 'animales', price: 4.5, dimensions: '8 x 5 x 6 cm',
          description: 'Perrito low-poly impreso con PET reciclado.', imageUrl: img('Dog Place', '1f8a4c'), colors, sizes: ['S', 'M', 'L'] },
        { pointsCost: 180, name: 'Zorro ESPE', category: 'animales', price: 5.0, dimensions: '9 x 4 x 9 cm',
          description: 'Zorro geométrico, mascota de EcoPrint.', imageUrl: img('Zorro ESPE', '14b8a6'), colors, sizes: ['S', 'M', 'L'] },
        { name: 'Gotita Vase', category: 'decoracion', price: 6.0, dimensions: '10 x 10 x 14 cm',
          description: 'Florero en forma de gota para escritorio.', imageUrl: img('Gotita Vase', '0f766e'), colors, sizes: ['M', 'L'] },
        { name: 'Vasina Vase', category: 'decoracion', price: 6.5, dimensions: '9 x 9 x 16 cm',
          description: 'Florero alto con textura facetada.', imageUrl: img('Vasina Vase', '15803d'), colors, sizes: ['M', 'L'] },
        { pointsCost: 80, name: 'Llavero University', category: 'accesorios', price: 2.0, dimensions: '5 x 3 x 0.5 cm',
          description: 'Llavero con el logo de la universidad.', imageUrl: img('Llavero ESPE', '0d9488'), colors, sizes: ['S'] },
        { pointsCost: 120, name: 'Porta celular', category: 'accesorios', price: 3.5, dimensions: '8 x 7 x 9 cm',
          description: 'Soporte para celular, ideal para estudiar.', imageUrl: img('Porta celular', '166534'), colors, sizes: ['M'] },
        { pointsCost: 250, name: 'Astronauta', category: 'personajes', price: 7.0, dimensions: '6 x 5 x 11 cm',
          description: 'Figura coleccionable de astronauta.', imageUrl: img('Astronauta', '115e59'), colors, sizes: ['S', 'M', 'L'] },
        { pointsCost: 200, name: 'Dinosaurio armable', category: 'armables', price: 5.5, dimensions: '12 x 4 x 8 cm',
          description: 'Rompecabezas 3D de piezas encajables: arma tu propio T-Rex.', imageUrl: img('Dino armable', '0f766e'), colors, sizes: ['M'] },
        { pointsCost: 160, name: 'Pulpo articulado', category: 'armables', price: 4.0, dimensions: '9 x 9 x 4 cm',
          description: 'Pulpo con tentáculos móviles impreso en una sola pieza.', imageUrl: img('Pulpo articulado', '14b8a6'), colors, sizes: ['S', 'M'] },
      ],
    });
  }

  if ((await prisma.reward.count()) === 0) {
    await prisma.reward.createMany({
      data: [
        { name: '10% en tu próxima figura', description: 'Descuento del 10% en un pedido del catálogo.',
          type: 'DESCUENTO_PORCENTAJE', value: 10, cost: 100, stock: 500 },
        { name: '25% en tu próxima figura', description: 'Descuento del 25% en un pedido del catálogo.',
          type: 'DESCUENTO_PORCENTAJE', value: 25, cost: 220, stock: 200 },
        { name: 'Cupón de $5', description: 'Cupón de $5 en negocios aliados de la ESPE.',
          type: 'CUPON', value: 5, cost: 400, stock: 50 },
      ],
    });
  }

  if ((await prisma.greenPoint.count()) < 4) {
    await prisma.greenPoint.deleteMany({ where: { recyclings: { none: {} } } });
    for (const [name, location, latitude, longitude] of [
      // Coordenadas aproximadas: ajústalas desde el panel de administrador
      ['Punto Verde Biblioteca', 'Entrada de la biblioteca, campus Sangolquí', -0.3127, -78.4452],
      ['Punto Verde Bloque H', 'Planta baja del Bloque H', -0.3135, -78.4461],
      ['Punto Verde Comedor', 'Junto al comedor universitario', -0.3141, -78.4447],
      ['Punto Verde Coliseo', 'Ingreso al coliseo', -0.3118, -78.4466],
    ] as const) {
      await prisma.greenPoint.create({
        data: {
          name, location, latitude, longitude,
          secret: randomBytes(32).toString('hex'),
          kioskKey: randomBytes(16).toString('hex'),
        },
      });
    }
  }

  const points = await prisma.greenPoint.findMany();
  console.log('\nSeed listo. Pantallas de los puntos verdes (kiosko):');
  for (const p of points) console.log(`  ${p.name}: /kiosk/${p.kioskKey}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

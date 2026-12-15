-- Foto, horario y reporte de contenedor lleno por punto verde
ALTER TABLE "GreenPoint" ADD COLUMN "photoUrl" TEXT;
ALTER TABLE "GreenPoint" ADD COLUMN "opensAt" TEXT;
ALTER TABLE "GreenPoint" ADD COLUMN "closesAt" TEXT;
ALTER TABLE "GreenPoint" ADD COLUMN "fullSince" TIMESTAMP(3);

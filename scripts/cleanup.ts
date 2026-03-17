import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runCleanup() {
  console.log(`[${new Date().toISOString()}] Starting automatic cleanup...`);

  try {
    const config = await prisma.systemConfig.findUnique({
      where: { key: "retention_days" },
    });
    const retentionDays = config ? parseInt(config.value, 10) : 30;

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    console.log(`Retention period: ${retentionDays} days (cutoff: ${cutoff.toISOString()})`);

    const expiredSlots = await prisma.slot.findMany({
      where: {
        deletedAt: { not: null, lte: cutoff },
      },
      select: { id: true, branchId: true },
    });

    if (expiredSlots.length === 0) {
      console.log("No expired slots to clean up");
      return;
    }

    console.log(`Found ${expiredSlots.length} expired slots to delete`);

    const slotIds = expiredSlots.map((s) => s.id);

    await prisma.$transaction(async (tx) => {
      const updatedCount = await tx.appointment.updateMany({
        where: { slotId: { in: slotIds } },
        data: { slotId: null },
      });
      console.log(`Cleared ${updatedCount.count} appointment references`);

      const deletedCount = await tx.slot.deleteMany({
        where: { id: { in: slotIds } },
      });
      console.log(`Deleted ${deletedCount.count} slots permanently`);

      for (const slot of expiredSlots) {
        await tx.auditLog.create({
          data: {
            action: "SLOT_HARD_DELETED",
            actorId: "system",
            actorRole: "ADMIN",
            targetEntity: "Slot",
            targetEntityId: slot.id,
            branchId: slot.branchId,
            metadata: {
              retentionDays,
              cutoffDate: cutoff.toISOString(),
              automated: true,
            },
          },
        });
      }
    });

    console.log(` Cleanup completed successfully - ${expiredSlots.length} slots removed`);
  } catch (error) {
    console.error(" Cleanup failed:", error);
    throw error;
  }
}

runCleanup()
  .then(() => {
    console.log("Cleanup service finished");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

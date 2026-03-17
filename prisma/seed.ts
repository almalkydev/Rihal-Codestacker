import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import seedData from "./seed-data.json";

const prisma = new PrismaClient();
function generateSlots(startDate: Date, days: number) {
  const slots: { date: Date; startTime: Date; endTime: Date }[] = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + d);

    for (let hour = 8; hour < 16; hour++) {
      const startTime = new Date(`1970-01-01T${String(hour).padStart(2, "0")}:00:00.000Z`);
      const endTime = new Date(`1970-01-01T${String(hour + 1).padStart(2, "0")}:00:00.000Z`);
      slots.push({ date, startTime, endTime });
    }
  }
  return slots;
}

async function main() {
  console.log("Seeding database...");

  const branchMap = new Map<string, string>();
  for (const branch of seedData.branches) {
    const record = await prisma.branch.upsert({
      where: { name: branch.name },
      update: { address: branch.address, phone: branch.phone },
      create: { name: branch.name, address: branch.address, phone: branch.phone },
    });
    branchMap.set(branch.name, record.id);
    console.log(`   Branch: ${branch.name}`);
  }

  const serviceTypeMap = new Map<string, string>(); // "branchName|serviceName" -> id
  for (const entry of seedData.serviceTypes) {
    const branchId = branchMap.get(entry.branchName)!;
    for (const service of entry.services) {
      const record = await prisma.serviceType.upsert({
        where: { branchId_name: { branchId, name: service.name } },
        update: { description: service.description },
        create: {
          name: service.name,
          description: service.description,
          branchId,
        },
      });
      serviceTypeMap.set(`${entry.branchName}|${service.name}`, record.id);
      console.log(`   ServiceType: ${service.name} @ ${entry.branchName}`);
    }
  }

  const adminHash = await bcrypt.hash(seedData.admin.password, 10);
  await prisma.user.upsert({
    where: { email: seedData.admin.email },
    update: { name: seedData.admin.name, passwordHash: adminHash },
    create: {
      email: seedData.admin.email,
      passwordHash: adminHash,
      name: seedData.admin.name,
      role: "ADMIN",
    },
  });
  console.log(`   Admin: ${seedData.admin.email}`);

  for (const manager of seedData.managers) {
    const branchId = branchMap.get(manager.branchName)!;
    const hash = await bcrypt.hash(manager.password, 10);
    await prisma.user.upsert({
      where: { email: manager.email },
      update: {
        name: manager.name,
        passwordHash: hash,
        managedBranchId: branchId,
      },
      create: {
        email: manager.email,
        passwordHash: hash,
        name: manager.name,
        role: "BRANCH_MANAGER",
        managedBranchId: branchId,
      },
    });
    console.log(`  ✓ Manager: ${manager.name} @ ${manager.branchName}`);
  }

  for (const staffMember of seedData.staff) {
    const branchId = branchMap.get(staffMember.branchName)!;
    const hash = await bcrypt.hash(staffMember.password, 10);

    const user = await prisma.user.upsert({
      where: { email: staffMember.email },
      update: { name: staffMember.name, passwordHash: hash },
      create: {
        email: staffMember.email,
        passwordHash: hash,
        name: staffMember.name,
        role: "STAFF",
      },
    });

    let staffRecord = await prisma.staff.findUnique({
      where: { userId: user.id },
    });
    if (!staffRecord) {
      staffRecord = await prisma.staff.create({
        data: { userId: user.id, branchId },
      });
    } else {
      staffRecord = await prisma.staff.update({
        where: { id: staffRecord.id },
        data: { branchId },
      });
    }

    for (const serviceName of staffMember.services) {
      const serviceTypeId = serviceTypeMap.get(
        `${staffMember.branchName}|${serviceName}`
      );
      if (serviceTypeId) {
        await prisma.staffServiceType.upsert({
          where: {
            staffId_serviceTypeId: {
              staffId: staffRecord.id,
              serviceTypeId,
            },
          },
          update: {},
          create: { staffId: staffRecord.id, serviceTypeId },
        });
      }
    }

    console.log(`   Staff: ${staffMember.name} @ ${staffMember.branchName}`);
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const slotTemplates = generateSlots(tomorrow, 7);
  for (const [branchName, branchId] of branchMap) {
    const serviceTypes = await prisma.serviceType.findMany({
      where: { branchId },
    });
    for (const serviceType of serviceTypes) {
      for (const template of slotTemplates) {

        const existing = await prisma.slot.findFirst({
          where: {
            branchId,
            serviceTypeId: serviceType.id,
            date: template.date,
            startTime: template.startTime,
            endTime: template.endTime,
          },
        });
        if (!existing) {
          await prisma.slot.create({
            data: {
              branchId,
              serviceTypeId: serviceType.id,
              date: template.date,
              startTime: template.startTime,
              endTime: template.endTime,
            },
          });
        }
      }
    }
    console.log(` Slots generated for: ${branchName}`);
  }

  await prisma.systemConfig.upsert({
    where: { key: "retention_days" },
    update: {},
    create: {
      key: "retention_days",
      value: process.env.RETENTION_DAYS_DEFAULT || "30",
    },
  });
  console.log("System config: retention_days");

  console.log("Seeding complete");
}
main()
  .catch((e) => {
    console.error("Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
